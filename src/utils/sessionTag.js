const { createHmac } = require('node:crypto');
const env = require('../config/env');

function sessionTag(user) {
  return createHmac('sha256', env.JWT_SECRET)
    .update(JSON.stringify([user.email, user.password_hash]))
    .digest('base64url');
}

module.exports = { sessionTag };
