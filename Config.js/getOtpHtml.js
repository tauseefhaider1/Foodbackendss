// A simple function that returns HTML for the OTP email
export const getOtpHtml = ({ email, otp }) => {
  return `
    <h2>Hello ${email}</h2>
    <p>Your OTP for login is:</p>
    <h3>${otp}</h3>
    <p>This OTP will expire in 5 minutes.</p>
  `;
};
