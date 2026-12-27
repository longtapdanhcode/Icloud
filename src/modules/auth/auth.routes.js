// Module: auth
// Endpoint dự kiến:
//   POST /api/auth/login
//   GET  /api/auth/me

const express = require("express");

const authController = require("./auth.controller");
const { authenticate } = require("../../middlewares/auth");

const router = express.Router();

// Đăng nhập, không cần token.
router.post("/login", authController.login);

// Lấy thông tin người dùng, bắt buộc có token hợp lệ.
router.get("/me", authenticate, authController.me);

const { rateLimit } = require('../../middlewares/rateLimit');
const { ok } = require('../../utils/response');
const service = require('./auth.service');
const limit = rateLimit({ windowMs: 900000, max: 15, message: 'Thử lại sau 15 phút.' });

router.put('/me', authenticate, limit, async (req, res) =>
  ok(res, await service.updateMe(req.user.id, req.body || {})));
router.put('/me/password', authenticate, limit, async (req, res) =>
  ok(res, await service.updateMe(req.user.id, req.body || {}, true)));

module.exports = router;
