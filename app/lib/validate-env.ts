/**
 * Environment variable validation
 * Ensures all required configuration is present at startup
 */

function validateEnv() {
  const required = [
    'API_BASE_URL',
    'POSTGRES_URL',
    'NEXTAUTH_SECRET',
  ];

  const missing = required.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}\n` +
      'See .env.example for configuration template.'
    );
  }
}

// Validate on module load if running in production
if (process.env.NODE_ENV === 'production') {
  validateEnv();
}

export { validateEnv };
