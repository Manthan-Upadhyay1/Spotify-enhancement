import bcrypt from 'bcryptjs';
import { User, DEFAULT_HOME_LAYOUT } from '../../models/index.js';
import { ApiError } from '../../utils/http.js';
import { env, isProd } from '../../config/env.js';
import { hashToken, signAccessToken, signRefreshToken, verifyRefreshToken } from '../../utils/tokens.js';
import { PlaybackSession } from '../../models/index.js';

const REFRESH_COOKIE = 'rs_refresh';
const cookieOpts = (req) => {
  const isHttps = Boolean(req?.secure || req?.headers?.['x-forwarded-proto'] === 'https');
  return {
    httpOnly: true,
    secure: isHttps || env.CROSS_SITE_COOKIES,
    sameSite: env.CROSS_SITE_COOKIES ? 'none' : 'lax',
    path: '/api/auth',
    maxAge: env.REFRESH_TTL_DAYS * 24 * 3600 * 1000,
  };
};

const clearCookieOpts = (req) => {
  const opts = cookieOpts(req);
  return {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: opts.path,
  };
};

const AVATAR_COLORS = ['#3B82F6', '#60A5FA', '#38BDF8', '#93C5FD', '#818CF8', '#9DA3AE'];

async function issueTokens(req, res, user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const expiresAt = new Date(Date.now() + env.REFRESH_TTL_DAYS * 24 * 3600 * 1000);
  await User.updateOne(
    { _id: user._id },
    {
      $push: { refreshTokens: { $each: [{ tokenHash: hashToken(refreshToken), expiresAt }], $slice: -10 } },
    }
  );
  res.cookie(REFRESH_COOKIE, refreshToken, cookieOpts(req));
  return accessToken;
}

export async function register(req, res) {
  const { username, email, password, displayName } = req.body;
  const exists = await User.findOne({ $or: [{ email }, { username }] }).lean();
  if (exists) throw ApiError.conflict('Username or email already in use');
  const user = await User.create({
    username,
    email,
    displayName: displayName || username,
    passwordHash: await bcrypt.hash(password, 10),
    avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
    preferences: { homeLayout: DEFAULT_HOME_LAYOUT },
  });
  await PlaybackSession.create({ userId: user._id });
  const accessToken = await issueTokens(req, res, user);
  res.status(201).json({ user: user.toPublic(), accessToken });
}

export async function login(req, res) {
  const { identifier, password } = req.body;
  const id = identifier.toLowerCase().trim();
  const user = await User.findOne({ $or: [{ email: id }, { username: id }] }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw ApiError.unauthorized('Incorrect username/email or password');
  }
  const accessToken = await issueTokens(req, res, user);
  res.json({ user: user.toPublic(), accessToken });
}

/** Rotates the refresh token (old one is revoked) and returns a new access token. */
export async function refresh(req, res) {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) throw ApiError.unauthorized('No session');
  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    throw ApiError.unauthorized('Session expired');
  }
  const tokenHash = hashToken(token);
  const user = await User.findOneAndUpdate(
    { _id: payload.sub, 'refreshTokens.tokenHash': tokenHash },
    { $pull: { refreshTokens: { tokenHash } } },
    { new: true }
  );
  if (!user) {
    res.clearCookie(REFRESH_COOKIE, clearCookieOpts(req));
    throw ApiError.unauthorized('Session revoked');
  }
  const accessToken = await issueTokens(req, res, user);
  res.json({ user: user.toPublic(), accessToken });
}

export async function logout(req, res) {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (token) {
    const tokenHash = hashToken(token);
    await User.updateOne({ 'refreshTokens.tokenHash': tokenHash }, { $pull: { refreshTokens: { tokenHash } } }).catch(() => {});
  }
  res.clearCookie(REFRESH_COOKIE, clearCookieOpts(req));
  res.json({ ok: true });
}

export async function me(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) throw ApiError.notFound('User not found');
  res.json({ user: user.toPublic() });
}

export async function updatePreferences(req, res) {
  const set = {};
  for (const [k, v] of Object.entries(req.body)) set[`preferences.${k}`] = v;
  const user = await User.findByIdAndUpdate(req.user.id, { $set: set }, { new: true, runValidators: true });
  res.json({ user: user.toPublic() });
}
