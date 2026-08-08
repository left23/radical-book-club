import NextAuth from "next-auth";
import type { NextAuthOptions } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import postgres from "postgres";
import bcrypt from "bcryptjs";

function getSqlClient() {
  const postgresUrl = process.env.POSTGRES_URL;
  if (!postgresUrl) {
    return null;
  }

  return postgres(postgresUrl, {
    ssl: "require",
  });
}

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
  },

  providers: [
    Credentials({
      credentials: {
        identifier: {},
        password: {},
      },

      async authorize(credentials) {
        const identifier = String(credentials?.identifier ?? "").trim();
        const password = String(credentials?.password ?? "");

        if (!identifier || !password) {
          return null;
        }

        const sql = getSqlClient();
        if (!sql) {
          console.error("POSTGRES_URL is not configured.");
          return null;
        }

        let users;
        try {
          users = await sql`
            SELECT id, name, email, password
            FROM users
            WHERE lower(email) = lower(${identifier}) OR lower(name) = lower(${identifier})
            LIMIT 1
          `;
        } catch (error) {
          console.error("Failed to query users table for credentials sign-in.", error);
          return null;
        }

        const user = users[0];

        if (!user) {
          return null;
        }

        const validPassword = await bcrypt.compare(
          password,
          user.password
        );

        if (!validPassword) {
          return null;
        }

        return {
          id: String(user.id),
          name: user.name,
          email: user.email,
        };
      },
    }),
  ],

  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
      }

      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
      }

      return session;
    },
  },

  pages: {
    signIn: "/login",
  },
};
