import { withAuth } from "next-auth/middleware";

export const middleware = withAuth({
  pages: {
    signIn: "/login",
  },
});

export const config = {
  matcher: [
    // protect mutating areas, not static files
    "/api/books/:path*",
    "/api/authors/:path*",
  ],
};
