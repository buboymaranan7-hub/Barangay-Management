// express-session store backed by the `sessions` table (works with Turso/libSQL).
const session = require("express-session");

function computeExpires(sess) {
  if (sess?.cookie?.expires) {
    const ts = new Date(sess.cookie.expires).getTime();
    if (!Number.isNaN(ts)) return ts;
  }
  const maxAge = Number(sess?.cookie?.maxAge);
  return Date.now() + (Number.isFinite(maxAge) && maxAge > 0 ? maxAge : 24 * 60 * 60 * 1000);
}

class DbSessionStore extends session.Store {
  constructor(db) {
    super();
    this.db = db;
  }

  get(sid, callback) {
    this.db
      .prepare("SELECT sess, expires FROM sessions WHERE sid = ?")
      .get(sid)
      .then(async (row) => {
        if (!row) return callback(null, null);
        if (Number(row.expires) <= Date.now()) {
          await this.db.prepare("DELETE FROM sessions WHERE sid = ?").run(sid);
          return callback(null, null);
        }
        return callback(null, JSON.parse(row.sess));
      })
      .catch((err) => callback(err));
  }

  set(sid, sess, callback = () => {}) {
    this.db
      .prepare(
        `INSERT INTO sessions (sid, sess, expires) VALUES (?, ?, ?)
         ON CONFLICT(sid) DO UPDATE SET sess = excluded.sess, expires = excluded.expires`
      )
      .run(sid, JSON.stringify(sess), computeExpires(sess))
      .then(() => {
        // Occasionally clear expired sessions so the table stays small.
        if (Math.random() < 0.02) {
          this.db.prepare("DELETE FROM sessions WHERE expires <= ?").run(Date.now()).catch(() => {});
        }
        callback(null);
      })
      .catch((err) => callback(err));
  }

  touch(sid, sess, callback = () => {}) {
    this.db
      .prepare("UPDATE sessions SET expires = ? WHERE sid = ?")
      .run(computeExpires(sess), sid)
      .then(() => callback(null))
      .catch((err) => callback(err));
  }

  destroy(sid, callback = () => {}) {
    this.db
      .prepare("DELETE FROM sessions WHERE sid = ?")
      .run(sid)
      .then(() => callback(null))
      .catch((err) => callback(err));
  }
}

module.exports = DbSessionStore;
