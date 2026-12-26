const jwt = require('jsonwebtoken');

const GUEST_YOUTH_MEMBER = {
  id: 'usr_member',
  fullName: 'Parish Youth Member',
  email: 'member@church.org',
  role: 'Youth Member'
};

const getJwtSecret = () =>
  process.env.JWT_SECRET || 'francisalian_youth_super_secret_jwt_key_2026';

const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];

  if (!token || token === 'member_token') {
    req.user = GUEST_YOUTH_MEMBER;
    return next();
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    req.user = decoded;
    return next();
  } catch (error) {
    req.user = GUEST_YOUTH_MEMBER;
    return next();
  }
};

const checkRole = (allowedRoles = []) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const userRole = req.user.role;
    if (allowedRoles.length > 0 && userRole !== 'Admin') {
      const isPriestWithLeaderAccess =
        userRole === 'Parish Priest' &&
        (allowedRoles.includes('Youth Leader') ||
          allowedRoles.includes('Secretary') ||
          allowedRoles.includes('Treasurer') ||
          allowedRoles.includes('Parish Priest'));

      if (!allowedRoles.includes(userRole) && !isPriestWithLeaderAccess) {
        return res.status(403).json({
          success: false,
          message: `Access denied. Action restricted to ${allowedRoles.join(', ')}.`
        });
      }
    }

    return next();
  };
};

module.exports = { authMiddleware, checkRole };
