const axios = require('axios');
const readline = require('readline');

// OAuth configuration
const OAUTH_CONFIG = {
    serverUrl: 'http://localhost:3000',
    clientId: 'test-client-id',
    clientSecret: 'test-client-secret',
    redirectUri: 'http://localhost:3001/callback',
    scope: 'read write profile'
};

// Create readline interface for user input
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

// State management
let authCode = null;
let accessToken = null;
let refreshToken = null;

// Utility function to make HTTP requests
async function makeRequest(method, url, data = null, headers = {}) {
    try {
        const config = {
            method,
            url,
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                ...headers
            }
        };

        if (data) {
            config.data = new URLSearchParams(data).toString();
        }

        const response = await axios(config);
        return { success: true, data: response.data };
    } catch (error) {
        return { 
            success: false, 
            error: error.response?.data || { error: error.message } 
        };
    }
}

// Step 1: Start OAuth flow
async function startOAuthFlow() {
    console.log('\n🚀 Starting OAuth 2.0 Authorization Code Flow...\n');
    
    const state = Math.random().toString(36).substring(7);
    const authUrl = `${OAUTH_CONFIG.serverUrl}/oauth/authorize?` +
        `response_type=code&` +
        `client_id=${OAUTH_CONFIG.clientId}&` +
        `redirect_uri=${encodeURIComponent(OAUTH_CONFIG.redirectUri)}&` +
        `scope=${encodeURIComponent(OAUTH_CONFIG.scope)}&` +
        `state=${state}`;

    console.log('📋 Authorization URL:');
    console.log(authUrl);
    console.log('\n⚠️  Please open this URL in your browser and complete the authorization.');
    console.log('   The server will redirect to: http://localhost:3001/callback?code=AUTH_CODE');
    console.log('   Copy the authorization code from the URL and paste it below.\n');

    return new Promise((resolve) => {
        rl.question('Enter the authorization code: ', (code) => {
            authCode = code.trim();
            console.log(`✅ Authorization code received: ${authCode}\n`);
            resolve(authCode);
        });
    });
}

// Step 2: Exchange code for token
async function exchangeCodeForToken() {
    if (!authCode) {
        console.log('❌ No authorization code available');
        return false;
    }

    console.log('🔄 Exchanging authorization code for access token...\n');

    const tokenData = {
        grant_type: 'authorization_code',
        code: authCode,
        redirect_uri: OAUTH_CONFIG.redirectUri,
        client_id: OAUTH_CONFIG.clientId,
        client_secret: OAUTH_CONFIG.clientSecret
    };

    const result = await makeRequest('POST', `${OAUTH_CONFIG.serverUrl}/oauth/token`, tokenData);

    if (result.success) {
        accessToken = result.data.access_token;
        refreshToken = result.data.refresh_token;

        console.log('✅ Tokens received successfully!');
        console.log('📄 Token Response:');
        console.log(JSON.stringify(result.data, null, 2));
        console.log(`\n🔑 Access Token: ${accessToken}`);
        console.log(`🔄 Refresh Token: ${refreshToken}\n`);
        return true;
    } else {
        console.log('❌ Failed to exchange code for token:');
        console.log(JSON.stringify(result.error, null, 2));
        return false;
    }
}

// Step 3: Access protected resource
async function getUserInfo() {
    if (!accessToken) {
        console.log('❌ No access token available');
        return false;
    }

    console.log('👤 Fetching user information...\n');

    const result = await makeRequest('GET', `${OAUTH_CONFIG.serverUrl}/oauth/userinfo`, null, {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
    });

    if (result.success) {
        console.log('✅ User info retrieved successfully!');
        console.log('📄 User Information:');
        console.log(JSON.stringify(result.data, null, 2));
        return true;
    } else {
        console.log('❌ Failed to get user info:');
        console.log(JSON.stringify(result.error, null, 2));
        return false;
    }
}

// Step 4: Token introspection
async function introspectToken() {
    if (!accessToken) {
        console.log('❌ No access token available');
        return false;
    }

    console.log('🔍 Introspecting access token...\n');

    const result = await makeRequest('POST', `${OAUTH_CONFIG.serverUrl}/oauth/introspect`, {
        token: accessToken
    });

    if (result.success) {
        console.log('✅ Token introspection successful!');
        console.log('📄 Token Information:');
        console.log(JSON.stringify(result.data, null, 2));
        return true;
    } else {
        console.log('❌ Failed to introspect token:');
        console.log(JSON.stringify(result.error, null, 2));
        return false;
    }
}

// Step 5: Refresh token
async function refreshAccessToken() {
    if (!refreshToken) {
        console.log('❌ No refresh token available');
        return false;
    }

    console.log('🔄 Refreshing access token...\n');

    const tokenData = {
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: OAUTH_CONFIG.clientId,
        client_secret: OAUTH_CONFIG.clientSecret
    };

    const result = await makeRequest('POST', `${OAUTH_CONFIG.serverUrl}/oauth/token`, tokenData);

    if (result.success) {
        accessToken = result.data.access_token;
        console.log('✅ Token refreshed successfully!');
        console.log('📄 New Token Response:');
        console.log(JSON.stringify(result.data, null, 2));
        console.log(`\n🔑 New Access Token: ${accessToken}\n`);
        return true;
    } else {
        console.log('❌ Failed to refresh token:');
        console.log(JSON.stringify(result.error, null, 2));
        return false;
    }
}

// Step 6: Revoke token
async function revokeToken() {
    if (!accessToken) {
        console.log('❌ No access token available');
        return false;
    }

    console.log('🗑️  Revoking access token...\n');

    const result = await makeRequest('POST', `${OAUTH_CONFIG.serverUrl}/oauth/revoke`, {
        token: accessToken,
        token_type_hint: 'access_token'
    });

    if (result.success) {
        console.log('✅ Token revoked successfully!');
        accessToken = null;
        refreshToken = null;
        authCode = null;
        return true;
    } else {
        console.log('❌ Failed to revoke token:');
        console.log(JSON.stringify(result.error, null, 2));
        return false;
    }
}

// Health check
async function healthCheck() {
    console.log('🏥 Checking server health...\n');

    const result = await makeRequest('GET', `${OAUTH_CONFIG.serverUrl}/health`, null, {
        'Content-Type': 'application/json'
    });

    if (result.success) {
        console.log('✅ Server is healthy!');
        console.log('📄 Server Status:');
        console.log(JSON.stringify(result.data, null, 2));
        return true;
    } else {
        console.log('❌ Server health check failed:');
        console.log(JSON.stringify(result.error, null, 2));
        return false;
    }
}

// Interactive menu
async function showMenu() {
    console.log('\n' + '='.repeat(50));
    console.log('🔐 OAuth 2.0 Test Client - Interactive Menu');
    console.log('='.repeat(50));
    console.log('1. Health Check');
    console.log('2. Start OAuth Flow');
    console.log('3. Exchange Code for Token');
    console.log('4. Get User Info');
    console.log('5. Introspect Token');
    console.log('6. Refresh Token');
    console.log('7. Revoke Token');
    console.log('8. Run Complete Flow');
    console.log('9. Exit');
    console.log('='.repeat(50));

    return new Promise((resolve) => {
        rl.question('\nSelect an option (1-9): ', async (choice) => {
            switch (choice.trim()) {
                case '1':
                    await healthCheck();
                    break;
                case '2':
                    await startOAuthFlow();
                    break;
                case '3':
                    await exchangeCodeForToken();
                    break;
                case '4':
                    await getUserInfo();
                    break;
                case '5':
                    await introspectToken();
                    break;
                case '6':
                    await refreshAccessToken();
                    break;
                case '7':
                    await revokeToken();
                    break;
                case '8':
                    await runCompleteFlow();
                    break;
                case '9':
                    console.log('\n👋 Goodbye!');
                    rl.close();
                    process.exit(0);
                    break;
                default:
                    console.log('❌ Invalid option. Please select 1-9.');
            }
            
            setTimeout(() => {
                showMenu().then(resolve);
            }, 1000);
        });
    });
}

// Run complete OAuth flow
async function runCompleteFlow() {
    console.log('\n🚀 Running Complete OAuth 2.0 Flow...\n');
    
    try {
        // Step 1: Health check
        console.log('Step 1: Health Check');
        await healthCheck();
        
        // Step 2: Start OAuth flow
        console.log('\nStep 2: Authorization');
        await startOAuthFlow();
        
        // Step 3: Exchange code for token
        console.log('\nStep 3: Token Exchange');
        const tokenSuccess = await exchangeCodeForToken();
        if (!tokenSuccess) {
            console.log('❌ Token exchange failed. Cannot continue.');
            return;
        }
        
        // Step 4: Get user info
        console.log('\nStep 4: User Information');
        await getUserInfo();
        
        // Step 5: Token introspection
        console.log('\nStep 5: Token Introspection');
        await introspectToken();
        
        // Step 6: Refresh token
        console.log('\nStep 6: Token Refresh');
        await refreshAccessToken();
        
        // Step 7: Get user info with new token
        console.log('\nStep 7: User Information (with refreshed token)');
        await getUserInfo();
        
        // Step 8: Revoke token
        console.log('\nStep 8: Token Revocation');
        await revokeToken();
        
        console.log('\n✅ Complete OAuth 2.0 flow executed successfully!');
        
    } catch (error) {
        console.log(`\n❌ Error during complete flow: ${error.message}`);
    }
}

// Main function
async function main() {
    console.log('🔐 OAuth 2.0 Mock Server Test Client');
    console.log('=====================================');
    console.log(`Server URL: ${OAUTH_CONFIG.serverUrl}`);
    console.log(`Client ID: ${OAUTH_CONFIG.clientId}`);
    console.log(`Redirect URI: ${OAUTH_CONFIG.redirectUri}`);
    console.log(`Scope: ${OAUTH_CONFIG.scope}`);
    
    // Check if server is running
    const healthResult = await healthCheck();
    if (!healthResult) {
        console.log('\n❌ Cannot connect to OAuth server. Please make sure it\'s running on http://localhost:3000');
        rl.close();
        process.exit(1);
    }
    
    // Start interactive menu
    await showMenu();
}

// Handle process termination
process.on('SIGINT', () => {
    console.log('\n\n👋 Goodbye!');
    rl.close();
    process.exit(0);
});

// Start the application
main().catch(console.error);
