import mongoose from 'mongoose';

const { Schema } = mongoose;

export const DEFAULT_HOME_LAYOUT = [
  { key: 'jump-back', visible: true },
  { key: 'moods', visible: true },
  { key: 'your-playlists', visible: true },
  { key: 'made-for-you', visible: true },
  { key: 'top-albums', visible: true },
  { key: 'artists', visible: true },
  { key: 'new-releases', visible: true },
];

const userSchema = new Schema(
  {
    username: { type: String, required: true, unique: true, trim: true, lowercase: true, minlength: 3, maxlength: 30 },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    passwordHash: { type: String, required: true, select: false },
    displayName: { type: String, trim: true, maxlength: 50 },
    avatarColor: { type: String, default: '#1ED760' },
    preferences: {
      homeLayout: {
        type: [{ key: String, visible: Boolean, _id: false }],
        default: () => DEFAULT_HOME_LAYOUT,
      },
      confirmQueueReplace: { type: Boolean, default: true },
      reduceMotion: { type: Boolean, default: false },
    },
    refreshTokens: {
      type: [{ tokenHash: String, expiresAt: Date, _id: false }],
      select: false,
      default: [],
    },
  },
  { timestamps: true }
);

userSchema.methods.toPublic = function toPublic() {
  return {
    _id: this._id,
    username: this.username,
    email: this.email,
    displayName: this.displayName || this.username,
    avatarColor: this.avatarColor,
    preferences: this.preferences,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
