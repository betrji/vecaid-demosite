import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
import {sql} from "drizzle-orm";
export const waitlist = sqliteTable("waitlist",{
  email:text("email").primaryKey(), createdAt:text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`)
});
export const sessions=sqliteTable("waitlist_sessions",{
  tokenHash:text("token_hash").primaryKey(), expiresAt:integer("expires_at").notNull()
}, t=>[index("waitlist_session_expiry").on(t.expiresAt)]);
