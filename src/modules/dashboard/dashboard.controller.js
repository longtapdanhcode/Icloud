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
    throw AppError.badRequest('Chọn 1, 7 hoặc 30 ngày.');
  }
  const { date } = req.query;
  const now = Date.now();
  if (date !== undefined) {
    if (days !== '1') throw AppError.badRequest('Chỉ chọn ngày cụ thể khi xem một ngày.');
    if (typeof date !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) {
      throw AppError.badRequest('Ngày không hợp lệ.');
    }
    if (Date.parse(date + 'T00:00:00+07:00') > now) {
      throw AppError.badRequest('Không thể chọn ngày trong tương lai.');
    }
  }
  return ok(res, await dashboardService.getMovements(Number(days), now, date));
}

module.exports = {
  getMovements,
  getSummary,
  getLowStock,
};
