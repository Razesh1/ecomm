import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { db } from "./db.js";
import "./loadEnv.js";

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL,
    },
    
    async (accessToken, refreshToken, profile, done) => {
      try {
        const provider = "google";
        const providerId = profile.id;
        const email = profile.emails?.[0]?.value?.toLowerCase();
        const name = profile.displayName;

        // 1) Existing provider account
        const [providerUser] = await db.query(
          "SELECT * FROM users WHERE provider=? AND provider_id=?",
          [provider, providerId]
        );
        if (providerUser.length) return done(null, providerUser[0]);

        // 2) Link an existing local account by email
        const [emailUser] = await db.query("SELECT * FROM users WHERE email=?", [email]);
        if (emailUser.length) {
          await db.query(
            "UPDATE users SET provider=?, provider_id=?, isVerified=1 WHERE id=?",
            [provider, providerId, emailUser[0].id]
          );

          const [linkedUser] = await db.query("SELECT * FROM users WHERE id=?", [
            emailUser[0].id,
          ]);
          return done(null, linkedUser[0]);
        }

        // 3) Create new OAuth user
        const [result] = await db.query(
          `INSERT INTO users (name, email, role, provider, provider_id, isVerified)
           VALUES (?, ?, ?, ?, ?, 1)`,
          [name, email, "customer", provider, providerId]
        );

        const [newUser] = await db.query("SELECT * FROM users WHERE id=?", [
          result.insertId,
        ]);

        done(null, newUser[0]);
      } catch (err) {
        done(err);
      }
    }
  )
);
