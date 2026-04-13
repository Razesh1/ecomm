export const forcePasswordChange = (req, res, next) => {
  const mustChange =
    req.user?.force_password_change === true ||
    req.user?.force_password_change === 1 ||
    req.user?.force_password_change === "1";

  // Only applies to users who must change password
  if (mustChange) {
    return res.status(403).json({
      message: "You must update your password before accessing this resource.",
    });
  }
  next();
};
