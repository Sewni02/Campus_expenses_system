const mongoose = require('mongoose');

// One row per important thing that happened: logins, logouts, password
// resets, and every create / edit / delete request made by a logged-in user.
// Rows are only ever INSERTED by the system. No route edits or deletes them.
const auditLogSchema = new mongoose.Schema(
  {
    // e.g. "LOGIN_SUCCESS", "LOGIN_FAILED", "ACCOUNT_LOCKED", "LOGOUT",
    //      "PASSWORD_RESET", or "DELETE /api/hardware/:id" for data changes
    action: { type: String, required: true, index: true },
    outcome: { type: String, enum: ['success', 'failed'], default: 'success' },

    // Who did it. Name / email / role are copied here on purpose: the log must
    // still make sense after the user is renamed or removed.
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    actorName: { type: String },
    actorEmail: { type: String },
    actorRole: { type: String },

    method: { type: String },
    path: { type: String },
    statusCode: { type: Number },
    ip: { type: String },
    userAgent: { type: String },

    // Small extra facts (route params, the email that was tried, ...).
    // Never put passwords, tokens or whole request bodies in here.
    details: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Old rows delete themselves so this collection cannot grow forever.
// Keep AUDIT_LOG_RETENTION_DAYS (default 730 = 2 years) of history. Set it to 0 to keep everything.
// Needs MongoDB to build a NEW index on createdAt (ascending). The old descending
// index "createdAt_-1" is no longer used and can be dropped:
//   db.auditlogs.dropIndex('createdAt_-1')
const retentionDays = Number(process.env.AUDIT_LOG_RETENTION_DAYS ?? 730);
if (Number.isFinite(retentionDays) && retentionDays > 0) {
  auditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: Math.round(retentionDays * 24 * 60 * 60) });
} else {
  auditLogSchema.index({ createdAt: 1 });
}

module.exports = mongoose.model('AuditLog', auditLogSchema);