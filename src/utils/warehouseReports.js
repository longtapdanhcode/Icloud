const writeExcel = require('write-excel-file/node');
const PDFDocument = require('pdfkit');
const AppError = require('./AppError');

const money = value => Number(value).toLocaleString('vi-VN', { maximumFractionDigits: 2 });
const localDate = value => new Date(value).toLocaleString('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit',
  day: '2-digit', month: '2-digit', year: 'numeric',
});
const amount = item => Math.round(item.unit_price * 100) * item.quantity / 100;

async function workbook(res, title, filename, widths, headers, rows) {
  if (!rows.length) throw AppError.badRequest('Không có dữ liệu phù hợp để xuất Excel.');
  const data = [headers.map(value => ({
    value, fontWeight: 'bold', color: '#FFFFFF', backgroundColor: '#183456',
    height: 28, alignVertical: 'center',
  }))];
  for (const [i, row] of rows.entries()) {
    const lines = Math.max(...row.map((v, j) => Math.ceil(String(v ?? '').length / (widths[j] * 0.82))));
    data.push(row.map(value => ({
      value: value ?? '', type: typeof value === 'number' ? Number : String,
      ...(typeof value === 'number' ? { format: Number.isInteger(value) ? '#,##0' : '#,##0.00' } : { wrap: true }),
      backgroundColor: i % 2 ? '#F0F5FA' : '#FFFFFF', color: '#172A42',
      height: Math.min(400, 10 + 16 * lines), alignVertical: 'center',
    })));
  }
  const bytes = await writeExcel(data, {
    sheet: title, stickyRowsCount: 1, columns: widths.map(width => ({ width })), orientation: 'landscape',
  }).toBuffer();
  res.set('Cache-Control', 'no-store').attachment(filename + '.xlsx').send(bytes);
}

async function exportAll(res, getPage, kind) {
  const catalog = kind === 'products';
  const data = [];
  const limit = 500;
  for (let offset = 0; ; offset += limit) {
    const page = await getPage({ offset, limit });
    const records = catalog ? page.items : page.rows;
    for (const item of records) {
      if (catalog) {
        const status = !item.quantity ? 'Hết hàng' : item.quantity <= item.min_stock ? 'Tồn thấp' : 'Đủ tồn';
        data.push([item.sku, item.name, item.category_name || 'Chưa phân loại', item.price,
          item.quantity, item.min_stock, status, amount({ unit_price: item.price, quantity: item.quantity })]);
      } else {
        for (const line of item.items) {
          data.push([item.id, localDate(item.created_at), item.type === 'IN' ? 'Nhập kho' : 'Xuất kho',
            item.supplier_name, item.created_by_name, line.sku, line.product_name,
            line.quantity, line.unit_price, amount(line), item.note]);
        }
      }
    }
    if (records.length < limit || offset + limit >= page.total) break;
  }
  if (catalog) return workbook(res, 'Sản phẩm', 'san-pham', [20, 38, 23, 20, 14, 17, 16, 26],
    ['Mã SKU', 'Tên sản phẩm', 'Danh mục', 'Giá bán (VNĐ)', 'Tồn kho', 'Tồn tối thiểu', 'Trạng thái', 'Giá trị tồn (VNĐ)'], data);
  return workbook(res, 'Nhập xuất kho', 'nhap-xuat-kho', [13, 23, 15, 32, 24, 18, 36, 13, 20, 23, 36],
    ['Mã phiếu', 'Ngày lập (GMT+7)', 'Loại phiếu', 'Nhà cung cấp', 'Người lập', 'Mã SKU', 'Sản phẩm',
      'Số lượng', 'Đơn giá (VNĐ)', 'Thành tiền (VNĐ)', 'Ghi chú'], data);
}

function receipt(res, tx) {
  const inbound = tx.type === 'IN';
  const title = inbound ? 'PHIẾU NHẬP KHO' : 'PHIẾU XUẤT KHO';
  const doc = new PDFDocument({ size: 'A4', margin: 0, info: { Title: title + ' #' + tx.id } });
  doc.registerFont('regular', require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf'));
  doc.registerFont('bold', require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf'));
  res.set('Cache-Control', 'no-store').attachment('phieu-' + (inbound ? 'nhap-' : 'xuat-') + tx.id + '.pdf');
  doc.pipe(res);
  const ink = '#142E50';
  const blue = '#235DC2';
  const cols = [38, 69, 290, 350, 447, 557];
  let y;
  let page = 0;
  function text(str, x, top, width, size = 9, bold = false, align = 'left', color = ink) {
    doc.font(bold ? 'bold' : 'regular').fontSize(size).fillColor(color)
      .text(String(str), x, top, { width, align, lineGap: 1 });
  }
  function cells(values, header = false) {
    values.forEach((v, i) => text(v, cols[i] + 5, y + 7, cols[i+1] - cols[i] - 10, 8.5,
      header, i >= 2 ? 'right' : 'left', header ? '#FFFFFF' : ink));
  }
  function startPage() {
    if (page++) doc.addPage();
    text('Cloud Inventory', 38, 32, 220, 12, true, 'left', blue);
    text('Mã phiếu #' + tx.id, 300, 34, 257, 10, true, 'right');
    doc.rect(38, 56, 519, 1).fill('#C7D4E6');
    text(title, 38, 73, 519, 18, true, 'center');
    text(localDate(tx.created_at) + ' (GMT+7)', 38, 103, 519, 9, false, 'center');
    text('Cloud Inventory   /   #' + tx.id, 38, 802, 280, 8);
    text('Trang ' + page, 400, 802, 157, 8, false, 'right');
    y = 133;
    if (page === 1) {
      const lines = ['Người lập phiếu  ·  ' + tx.created_by_name];
      if (inbound) lines.push('Nhà cung cấp  ·  ' + (tx.supplier_name || 'Chưa ghi nhận'));
      if (tx.note) lines.push('Ghi chú  ·  ' + tx.note.replace(/\s+/g, ' '));
      for (const line of lines) {
        text(line, 38, y, 519);
        y = doc.y + 6;
      }
      y += 9;
    }
  }
  function heading() {
    doc.rect(38, y, 519, 26).fill(ink);
    cells(['STT', 'Sản phẩm / SKU', 'SL', 'Đơn giá (₫)', 'Thành tiền (₫)'], true);
    y += 26;
  }
  startPage();
  heading();
  let total = 0;
  for (const [index, item] of tx.items.entries()) {
    const values = [index + 1, item.product_name + '\n' + item.sku, money(item.quantity),
      money(item.unit_price), money(amount(item))];
    doc.font('regular').fontSize(8.5);
    const h = 15 + Math.max(...values.map((v, i) => doc.heightOfString(String(v),
      { width: cols[i+1] - cols[i] - 10, lineGap: 1 })));
    if (y + h > 777) { startPage(); heading(); }
    if (index % 2 === 0) doc.rect(38, y, 519, h).fill('#F0F5FA');
    cells(values);
    total += Math.round(amount(item) * 100);
    y += h;
  }
  if (y + 149 > 780) startPage();
  doc.rect(38, y, 519, 1).fill(blue);
  text('Tổng tiền', 43, y + 12, 210, 11, true);
  text(money(total / 100) + ' ₫', 255, y + 10, 297, 13, true, 'right', blue);
  ['Người lập phiếu', inbound ? 'Người giao hàng' : 'Người nhận hàng', 'Thủ kho'].forEach((name, i) => {
    text(name, 38 + i * 173, y + 57, 173, 10, true, 'center');
    text('(Ký, ghi rõ họ tên)', 38 + i * 173, y + 74, 173, 8, false, 'center');
  });
  doc.end();
}

module.exports = { exportAll, receipt };
