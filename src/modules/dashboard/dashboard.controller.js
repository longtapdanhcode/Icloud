const AppError = require('../../utils/AppError');
const dashboardService = require("./dashboard.service");
const { ok } = require("../../utils/response");

/**
 * Controller: Dashboard
 */

/**
 * GET /api/dashboard/summary
 * Lấy các số liệu tổng quan kho hàng
 */
async function getSummary(req, res) {
  const summary = await dashboardService.getSummary();
  return ok(res, summary);
}

/**
 * GET /api/dashboard/low-stock
 * Lấy danh sách sản phẩm cảnh báo tồn kho thấp (quantity <= min_stock)
 */
async function getLowStock(req, res) {
  const products = await dashboardService.getLowStockProducts();
  return ok(res, products);
}

async function getMovements(req, res) {
  const days = req.query.days ?? '7';
  if (!['1', '7', '30'].includes(days)) {
    throw AppError.badRequest('Chọn hôm nay, 7 ngày hoặc 30 ngày.');
  }
  return ok(res, await dashboardService.getMovements(Number(days)));
}

module.exports = {
  getMovements,
  getSummary,
  getLowStock,
};
