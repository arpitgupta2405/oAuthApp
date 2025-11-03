# OAuth 2.0 Mock Server

A comprehensive Node.js mock server that mimics OAuth 2.0 functionality for testing and development purposes. This server implements the standard OAuth 2.0 authorization code flow and provides all necessary endpoints for OAuth 2.0 testing.

## Features

- ✅ **Authorization Code Flow** - Complete implementation of the OAuth 2.0 authorization code grant
- ✅ **Token Management** - Access tokens, refresh tokens, and token introspection
- ✅ **User Info Endpoint** - Standard OpenID Connect userinfo endpoint
- ✅ **Token Revocation** - RFC 7009 compliant token revocation
- ✅ **JWT Tokens** - JSON Web Tokens for secure token handling
- ✅ **CORS Support** - Cross-origin resource sharing enabled
- ✅ **Health Check** - Server health monitoring endpoint

## Quick Start

### 1. Installation

```bash
# Clone or download the project
cd oAuthApp

# Install dependencies
npm install
```

### 2. Start the Server

```bash
# Development mode with auto-restart
npm run dev

# Or start normally
npm start
```

The server will start on `http://localhost:3000` by default.

### 3. Test the Server

Visit `http://localhost:3000/health` to verify the server is running.

## OAuth 2.0 Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/oauth/authorize` | GET | Authorization endpoint for user consent |
| `/oauth/token` | POST | Token endpoint for exchanging codes/tokens |
| `/oauth/userinfo` | GET | User information endpoint |
| `/oauth/introspect` | POST | Token introspection endpoint |
| `/oauth/revoke` | POST | Token revocation endpoint |
| `/health` | GET | Server health check |

## Test Credentials

The server comes pre-configured with test credentials:

### OAuth Client
- **Client ID**: `test-client-id`
- **Client Secret**: `test-client-secret`
- **Redirect URIs**: 
  - `http://localhost:3001/callback`
  - `http://localhost:8080/callback`

### Test User
- **Email**: `testuser@example.com`
- **Password**: `password123`
- **Available Scopes**: `read`, `write`, `profile`

## OAuth 2.0 Flow Examples

### 1. Authorization Code Flow

#### Step 1: Redirect to Authorization Endpoint

```http
GET /oauth/authorize?response_type=code&client_id=test-client-id&redirect_uri=http://localhost:3001/callback&scope=read%20write&state=xyz123
```

#### Step 2: Exchange Authorization Code for Tokens

```http
POST /oauth/token
Content-Type: application/x-www-form-urlencoded

grant_type=authorization_code&code=AUTH_CODE&redirect_uri=http://localhost:3001/callback&client_id=test-client-id&client_secret=test-client-secret
```

**Response:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "Bearer",
  "expires_in": 3600,
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "scope": "read write"
}
```

### 2. Access Protected Resource

```http
GET /oauth/userinfo
Authorization: Bearer YOUR_ACCESS_TOKEN
```

**Response:**
```json
{
  "sub": "user-123",
  "name": "Test User",
  "email": "testuser@example.com",
  "email_verified": true
}
```

### 3. Refresh Token

```http
POST /oauth/token
Content-Type: application/x-www-form-urlencoded

grant_type=refresh_token&refresh_token=YOUR_REFRESH_TOKEN&client_id=test-client-id&client_secret=test-client-secret
```

### 4. Token Introspection

```http
POST /oauth/introspect
Content-Type: application/x-www-form-urlencoded

token=YOUR_ACCESS_TOKEN
```

**Response:**
```json
{
  "active": true,
  "sub": "user-123",
  "client_id": "test-client-id",
  "scope": "read write",
  "exp": 1640995200
}
```

### 5. Token Revocation

```http
POST /oauth/revoke
Content-Type: application/x-www-form-urlencoded

token=YOUR_ACCESS_TOKEN&token_type_hint=access_token
```

## Testing with cURL

### Complete OAuth Flow Test

```bash
# 1. Start authorization flow (this will redirect, so we'll simulate the callback)
curl -X GET "http://localhost:3000/oauth/authorize?response_type=code&client_id=test-client-id&redirect_uri=http://localhost:3001/callback&scope=read%20write&state=test123"

# 2. Exchange code for token (use the code from the redirect URL)
curl -X POST "http://localhost:3000/oauth/token" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=authorization_code&code=YOUR_CODE&redirect_uri=http://localhost:3001/callback&client_id=test-client-id&client_secret=test-client-secret"

# 3. Access user info
curl -X GET "http://localhost:3000/oauth/userinfo" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

## Environment Variables

You can customize the server behavior using environment variables:

```bash
PORT=3000                    # Server port (default: 3000)
JWT_SECRET=your-secret-key   # JWT signing secret (default: 'your-secret-key-change-in-production')
```

## Project Structure

```
oAuthApp/
├── server.js           # Main server file with OAuth endpoints
├── package.json        # Node.js dependencies and scripts
├── README.md          # This documentation
└── examples/          # Example client implementations
    ├── simple-client.html
    └── node-client.js
```

## Security Notes

⚠️ **This is a mock server for testing purposes only!**

- Do not use in production environments
- JWT secret is hardcoded for simplicity
- User credentials are stored in memory
- No rate limiting or advanced security features

## Contributing

Feel free to submit issues and enhancement requests!

## License

MIT License - feel free to use this for your testing needs.
