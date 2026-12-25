import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "./prisma";

export const auth = betterAuth({
  appName: "Rate My Pic",
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,

  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
  },

  advanced: {
    database: {
      generateId: "uuid",
    },
  },

  user: {
    additionalFields: {
      displayName: {
        type: "string",
        required: false,
        input: true,
        fieldName: "displayName",
      },
      username: {
        type: "string",
        required: false,
        input: true,
        fieldName: "username",
      },
      role: {
        type: "string",
        required: false,
        defaultValue: "user",
        input: false,
      },
      accountStatus: {
        type: "string",
        required: false,
        defaultValue: "active",
        input: false,
        fieldName: "accountStatus",
      },
    },
  },

  plugins: [nextCookies()],
});
