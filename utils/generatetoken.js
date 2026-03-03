// utils/generateToken.js
import jwt from 'jsonwebtoken';

const generateTokens = async (userId, res) => {
  console.log('🔧 generateToken called with userId:', userId);
  
  try {
    // Check if secret exists
    if (!process.env.ACCESS_TOKEN_SECRET) {
      console.error('❌ ACCESS_TOKEN_SECRET is missing!');
      throw new Error('ACCESS_TOKEN_SECRET not configured');
    }
    
    // Create token
    console.log('🔧 Creating JWT with secret length:', process.env.ACCESS_TOKEN_SECRET.length);
    const token = jwt.sign(
      { id: userId },
      process.env.ACCESS_TOKEN_SECRET,
      { expiresIn: '7d' }
    );
    console.log('🔧 JWT created successfully, token length:', token.length);

    // Cookie options
    const isProduction = process.env.NODE_ENV === 'production';
    console.log('🔧 Environment:', process.env.NODE_ENV, 'isProduction:', isProduction);
    
    const cookieOptions = {
      httpOnly: true,
      secure: false, // FORCE false for localhost HTTP - change this!
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      path: '/'
    };
    
    console.log('🔧 Cookie options:', cookieOptions);

    // Set cookie in response
    res.cookie('accessToken', token, cookieOptions);
    console.log('🔧 Cookie set in response');

    // Verify cookie was set
    const cookiesSet = res.getHeaders()['set-cookie'];
    console.log('🔧 Cookies in headers after set:', cookiesSet);

    return token;
  } catch (error) {
    console.error('❌ Error in generateToken:', error);
    throw error;
  }
};

export default generateTokens;