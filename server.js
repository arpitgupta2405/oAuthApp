const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// JWT Secret (in production, use environment variable)
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// In-memory storage (in production, use a database)
const clients = new Map();
const users = new Map();
const authorizationCodes = new Map();
const accessTokens = new Map();
const refreshTokens = new Map();

// Initialize with sample data
const initializeSampleData = () => {
  // Sample OAuth clients
  clients.set('test-client-id', {
    id: 'test-client-id',
    secret: 'test-client-secret',
    redirectUris: ['http://localhost.io:4000/connection/oauth2callback', 'http://localhost:3001/callback', 'http://localhost:8080/callback'],
    grantTypes: ['authorization_code', 'refresh_token'],
    scopes: ['read', 'write', 'profile']
  });

  // Sample users
  const hashedPassword = bcrypt.hashSync('password123', 10);
  users.set('testuser@example.com', {
    id: 'user-123',
    email: 'testuser@example.com',
    password: hashedPassword,
    name: 'Test User',
    scopes: ['read', 'write', 'profile']
  });
};

// Initialize sample data
initializeSampleData();

// Utility functions
const generateAccessToken = (userId, clientId, scopes) => {
  const tokenId = uuidv4();
  const token = jwt.sign(
    { 
      sub: userId, 
      client_id: clientId, 
      scopes: scopes,
      token_id: tokenId,
      iat: Math.floor(Date.now() / 1000)
    },
    JWT_SECRET,
    { expiresIn: '1h' }
  );
  
  accessTokens.set(tokenId, {
    token,
    userId,
    clientId,
    scopes,
    expiresAt: Date.now() + (60 * 60 * 1000) // 1 hour
  });
  
  return token;
};

const generateRefreshToken = (userId, clientId) => {
  const tokenId = uuidv4();
  const token = jwt.sign(
    { 
      sub: userId, 
      client_id: clientId,
      token_id: tokenId,
      iat: Math.floor(Date.now() / 1000)
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
  
  refreshTokens.set(tokenId, {
    token,
    userId,
    clientId,
    expiresAt: Date.now() + (7 * 24 * 60 * 60 * 1000) // 7 days
  });
  
  return token;
};

// OAuth 2.0 Endpoints

// 1. Authorization Endpoint
app.get('/oauth/authorize', (req, res) => {
  const { 
    response_type, 
    client_id, 
    redirect_uri, 
    scope, 
    state 
  } = req.query;

  // Validate required parameters
  if (!response_type || !client_id || !redirect_uri) {
    return res.status(400).json({
      error: 'invalid_request',
      error_description: 'Missing required parameters'
    });
  }

  // Validate client
  const client = clients.get(client_id);
  if (!client) {
    return res.status(400).json({
      error: 'invalid_client',
      error_description: 'Invalid client_id'
    });
  }

  // Validate redirect URI
  if (!client.redirectUris.includes(redirect_uri)) {
    return res.status(400).json({
      error: 'invalid_request',
      error_description: 'Invalid redirect_uri'
    });
  }

  // For simplicity, we'll auto-approve and redirect
  // In a real implementation, you'd show a login/consent page
  const user = users.get('testuser@example.com');
  const requestedScopes = scope ? scope.split(' ') : ['read'];
  
  // Generate authorization code
  const authCode = uuidv4();
  authorizationCodes.set(authCode, {
    userId: user.id,
    client_id,
    scopes: requestedScopes,
    redirectUri: redirect_uri,
    expiresAt: Date.now() + (10 * 60 * 1000) // 10 minutes
  });

  // Redirect with authorization code
  const redirectUrl = new URL(redirect_uri);
  redirectUrl.searchParams.set('code', authCode);
  if (state) redirectUrl.searchParams.set('state', state);

  res.redirect(redirectUrl.toString());
});

// 2. Token Endpoint
app.post('/oauth/token', (req, res) => {
  const { 
    grant_type, 
    code, 
    redirect_uri, 
    client_id, 
    client_secret,
    refresh_token 
  } = req.body;

  // Validate client credentials
  const client = clients.get(client_id);
  if (!client || client.secret !== client_secret) {
    return res.status(401).json({
      error: 'invalid_client',
      error_description: 'Invalid client credentials'
    });
  }

  if (grant_type === 'authorization_code') {
    // Handle authorization code grant
    if (!code || !redirect_uri) {
      return res.status(400).json({
        error: 'invalid_request',
        error_description: 'Missing code or redirect_uri'
      });
    }

    const authCodeData = authorizationCodes.get(code);
    if (!authCodeData) {
      return res.status(400).json({
        error: 'invalid_grant',
        error_description: 'Invalid authorization code'
      });
    }

    if (authCodeData.expiresAt < Date.now()) {
      authorizationCodes.delete(code);
      return res.status(400).json({
        error: 'invalid_grant',
        error_description: 'Authorization code expired'
      });
    }

    if (authCodeData.redirectUri !== redirect_uri) {
      return res.status(400).json({
        error: 'invalid_grant',
        error_description: 'Invalid redirect_uri'
      });
    }

    // Generate tokens
    const accessToken = generateAccessToken(
      authCodeData.userId, 
      client_id, 
      authCodeData.scopes
    );
    const refreshToken = generateRefreshToken(authCodeData.userId, client_id);

    // Clean up authorization code
    authorizationCodes.delete(code);

    res.json({
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: 3600,
      refresh_token: refreshToken,
      scope: authCodeData.scopes.join(' ')
    });

  } else if (grant_type === 'refresh_token') {
    // Handle refresh token grant
    if (!refresh_token) {
      return res.status(400).json({
        error: 'invalid_request',
        error_description: 'Missing refresh_token'
      });
    }

    try {
      const decoded = jwt.verify(refresh_token, JWT_SECRET);
      const refreshTokenData = refreshTokens.get(decoded.token_id);
      
      if (!refreshTokenData || refreshTokenData.expiresAt < Date.now()) {
        return res.status(400).json({
          error: 'invalid_grant',
          error_description: 'Invalid or expired refresh token'
        });
      }

      // Generate new access token
      const user = users.get('testuser@example.com');
      const accessToken = generateAccessToken(
        refreshTokenData.userId,
        client_id,
        user.scopes
      );

      res.json({
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: 3600,
        scope: user.scopes.join(' ')
      });

    } catch (error) {
      return res.status(400).json({
        error: 'invalid_grant',
        error_description: 'Invalid refresh token'
      });
    }

  } else {
    return res.status(400).json({
      error: 'unsupported_grant_type',
      error_description: 'Grant type not supported'
    });
  }
});

// 3. User Info Endpoint
app.get('/oauth/userinfo', (req, res) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'invalid_token',
      error_description: 'Missing or invalid authorization header'
    });
  }

  const token = authHeader.substring(7);
  
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const tokenData = accessTokens.get(decoded.token_id);
    
    if (!tokenData || tokenData.expiresAt < Date.now()) {
      return res.status(401).json({
        error: 'invalid_token',
        error_description: 'Token expired or invalid'
      });
    }

    const user = users.get('testuser@example.com');
    
    res.json({
      sub: user.id,
      name: user.name,
      email: user.email,
      email_verified: true
    });

  } catch (error) {
    return res.status(401).json({
      error: 'invalid_token',
      error_description: 'Invalid token'
    });
  }
});

// 4. Token Introspection Endpoint
app.post('/oauth/introspect', (req, res) => {
  const { token } = req.body;
  
  if (!token) {
    return res.status(400).json({
      error: 'invalid_request',
      error_description: 'Missing token parameter'
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const tokenData = accessTokens.get(decoded.token_id);
    
    if (!tokenData || tokenData.expiresAt < Date.now()) {
      return res.json({
        active: false
      });
    }

    res.json({
      active: true,
      sub: tokenData.userId,
      client_id: tokenData.clientId,
      scope: tokenData.scopes.join(' '),
      exp: Math.floor(tokenData.expiresAt / 1000)
    });

  } catch (error) {
    res.json({
      active: false
    });
  }
});

// 5. Token Revocation Endpoint
app.post('/oauth/revoke', (req, res) => {
  const { token, token_type_hint } = req.body;
  
  if (!token) {
    return res.status(400).json({
      error: 'invalid_request',
      error_description: 'Missing token parameter'
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    
    // Remove from access tokens
    accessTokens.delete(decoded.token_id);
    
    // Remove from refresh tokens if it's a refresh token
    if (token_type_hint === 'refresh_token') {
      refreshTokens.delete(decoded.token_id);
    }

    res.status(200).json({ success: true });

  } catch (error) {
    // Token might be invalid, but we still return success
    res.status(200).json({ success: true });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    endpoints: {
      authorize: '/oauth/authorize',
      token: '/oauth/token',
      userinfo: '/oauth/userinfo',
      introspect: '/oauth/introspect',
      revoke: '/oauth/revoke'
    }
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 OAuth 2.0 Mock Server running on http://localhost:${PORT}`);
  console.log(`📋 Available endpoints:`);
  console.log(`   GET  /oauth/authorize - Authorization endpoint`);
  console.log(`   POST /oauth/token - Token endpoint`);
  console.log(`   GET  /oauth/userinfo - User info endpoint`);
  console.log(`   POST /oauth/introspect - Token introspection`);
  console.log(`   POST /oauth/revoke - Token revocation`);
  console.log(`   GET  /health - Health check`);
  console.log(`\n🔑 Test credentials:`);
  console.log(`   Client ID: test-client-id`);
  console.log(`   Client Secret: test-client-secret`);
  console.log(`   User: testuser@example.com / password123`);
});

module.exports = app;
