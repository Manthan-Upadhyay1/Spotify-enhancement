import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import * as models from "../models/index.js";

// const path = require("path");

// require("dotenv").config({
//   path: path.resolve(__dirname, "../../.env"),
// });

// console.log("Loaded ENV file:", path.resolve(__dirname, "../../.env"));

// console.log(
//   "MongoDB hostname:",
//   process.env.MONGO_URI?.split("@")[1]?.split("/")[0],
// );

dotenv.config({
    path: path.resolve(process.cwd(), ".env")
});

console.log("ENV loaded:", path.resolve(process.cwd(), ".env"));

console.log(
    "MongoDB hostname:",
    process.env.MONGO_URI?.split("@")[1]?.split("/")[0]
);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const SOURCE_URI =
  process.env.SOURCE_MONGO_URI || "mongodb://127.0.0.1:27017/resonance";
const args = process.argv.slice(2);
const replaceFlag = args.includes("--replace");
const targetArg = args.find((a) => !a.startsWith("--"));
const envMongoUri =
  process.env.MONGO_URI && process.env.MONGO_URI !== SOURCE_URI
    ? process.env.MONGO_URI
    : "";
const TARGET_URI =
  process.env.TARGET_MONGO_URI || targetArg || envMongoUri || "";

const PROTECTED_DBS = new Set(["test", "admin", "local", "config"]);
const MODEL_LIST = [
  models.User,
  models.Artist,
  models.Album,
  models.Track,
  models.Folder,
  models.Tag,
  models.Playlist,
  models.PlaylistItem,
  models.Vote,
  models.LibraryItem,
  models.PlaybackSession,
  models.QueueHistory,
  models.ListeningHistory,
  models.ActionLog,
];

async function pushLocalToAtlas() {
  if (!TARGET_URI || !/^mongodb(\+srv)?:\/\//.test(TARGET_URI)) {
    throw new Error(
      "Provide TARGET_MONGO_URI (or pass the Atlas mongodb+srv:// URI as an argument).",
    );
  }
  if (SOURCE_URI === TARGET_URI) {
    throw new Error("Source and target MongoDB URIs must be different.");
  }

  const srcConn = await mongoose
    .createConnection(SOURCE_URI, { serverSelectionTimeoutMS: 5000 })
    .asPromise();
  await mongoose.connect(TARGET_URI, { serverSelectionTimeoutMS: 10000 });
  const dstDb = mongoose.connection.db;
  const targetDbName = mongoose.connection.name;

  try {
    if (!targetDbName || PROTECTED_DBS.has(targetDbName)) {
      throw new Error(
        `Refusing to write to "${targetDbName}". Include an isolated database name such as /resonance before ? in your Atlas URI.`,
      );
    }

    const srcCollections = (await srcConn.db.listCollections().toArray())
      .map((c) => c.name)
      .filter((name) => !name.startsWith("system."));

    if (!srcCollections.length) {
      throw new Error(
        `No collections found in source database "${srcConn.name}". Run "npm run seed" locally first.`,
      );
    }

    const existingDst = await dstDb.listCollections().toArray();
    for (const col of existingDst) {
      const count = await dstDb.collection(col.name).estimatedDocumentCount();
      if (count > 0 && !replaceFlag) {
        throw new Error(
          `Target database "${targetDbName}" already has data in "${col.name}" (${count} docs). Re-run with --replace to overwrite "${targetDbName}".`,
        );
      }
    }

    let totalDocs = 0;
    for (const name of srcCollections) {
      const docs = await srcConn.db.collection(name).find({}).toArray();
      const dstCol = dstDb.collection(name);
      await dstCol.deleteMany({});
      if (docs.length > 0) {
        await dstCol.insertMany(docs, { ordered: true });
      }
      totalDocs += docs.length;
      console.log(`[copy] ${name}: ${docs.length} document(s)`);
    }

    await models.Track.collection.dropIndex("track_text").catch(() => {});
    await Promise.all(MODEL_LIST.map((m) => m.syncIndexes()));

    console.log(
      `[done] Copied ${totalDocs} documents across ${srcCollections.length} collections → ${mongoose.connection.host}/${targetDbName}`,
    );
  } finally {
    await srcConn.close().catch(() => {});
    await mongoose.disconnect().catch(() => {});
  }
}

pushLocalToAtlas().catch((err) => {
  console.error("[push] failed:", err.message);
  process.exit(1);
});
