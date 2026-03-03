import User from "../models/usermodel.js";

export const getMyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");

    if (!user) {
      return res.status(404).json({ success: false });
    }

    res.json({
      success: true,
      profile: user,
    });
  } catch (error) {
    res.status(500).json({ success: false });
  }
};
