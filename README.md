# Future v3.5.0

Future là dashboard theo dõi hợp đồng vĩnh cửu USDT trên Binance Futures. Bạn có thể xem sổ lệnh theo thời gian thực, nhận cảnh báo và so sánh khối lượng giao dịch giữa 7 sàn. Các mốc thời gian hiển thị theo giờ Việt Nam (UTC+7).

## Các màn hình chính

| Màn hình | Chức năng |
| --- | --- |
| **Order Book** | Theo dõi tối đa 50 coin. Kéo thả từng thẻ để sắp xếp, xem giá giữa bid/ask, tổng lệnh chờ mua và bán trong vùng ±5% cùng độ mất cân bằng (Imbalance). |
| **Basis** | So sánh giá Futures với giá chỉ số (Index) trên khung 15 phút. **Pump** phát hiện chênh lệch mở rộng nhanh. **Recovery** tìm các trường hợp Basis âm thu hẹp và giá Futures phục hồi từ đáy. |
| **Cảnh báo** | Đặt khung nến, hướng và ngưỡng biến động giá. Với Order Book, phát hiện Imbalance đổi dấu và vượt ngưỡng giữa hai mốc 15 phút liên tiếp, dựa trên số liệu tại mốc hoặc trung bình kỳ. |
| **Tìm kiếm** | Lọc hợp đồng theo tỷ lệ Long/Short của toàn thị trường hoặc nhóm Top Trader. Chọn kỳ vừa đóng hoặc một mốc trong 30 ngày gần nhất. |
| **Cài đặt** | Cấu hình thông báo Web và Telegram, đổi mật khẩu, chọn ghi nhớ đăng nhập 7, 30 hoặc 90 ngày và quản lý các phiên đăng nhập. |

## Theo dõi một coin

1. Trong **Order Book**, nhấn **+ Add**, nhập mã như `BTCUSDT` rồi nhấn Enter.
2. Chọn thẻ coin để xem **Tường ±5%** hoặc **Tường ±10%**. Chọn Top 5 hoặc Top 10 để xem các lệnh chờ lớn nhất mỗi bên. Tab **Lịch sử** lưu số liệu theo kỳ 15 phút.
3. Nhấn tên coin ở đầu bảng chi tiết để chuyển sang coin khác đang theo dõi.

Nhãn `MANUAL` chỉ coin thêm thủ công, `BASIS` chỉ tín hiệu Basis và `PUMP 4H` là ví dụ về cảnh báo giá khung 4 giờ. Tín hiệu Basis hoặc giá mới tự thêm coin nếu còn chỗ, hoặc đặt lại hạn theo dõi thành 12 giờ. Cảnh báo Order Book không gia hạn coin.

**Lưu ý khi xóa** — Xóa coin sẽ xóa cả lịch sử Order Book của coin đó. Lịch sử cảnh báo được giữ riêng trong 7 ngày.

## Phân tích tín hiệu

Nhấn tên coin trong **Basis** hoặc **Cảnh báo → Biến động giá** để mở bảng chi tiết.

- **Basis** chỉ xuất hiện với tín hiệu Basis. Biểu đồ đường cho thấy giá Futures và Index tại cùng thời điểm.
- **Chart** mở ở khung 15m. Có thể đổi sang 1m, 5m, 1h hoặc 4h. Chọn **Lúc cảnh báo** để xem dữ liệu đến vạch tím hoặc **Hiện tại** để theo dõi diễn biến tiếp theo.
- **Data** hiển thị tỷ lệ Long/Short và lịch sử Order Book đã ghi nhận.
- **Volume** so sánh giá trị giao dịch USDT trên Binance, Bybit, KuCoin, Gate, Bitget, MEXC và OKX theo khung 1h, 4h, 12h hoặc 24h. Xem cột Volume theo thứ tự giảm dần để tìm sàn giao dịch nhiều nhất. Ô càng lớn thì tỷ trọng càng cao.

### Thao tác trên biểu đồ nến

- Nhấn vào biểu đồ để bật kéo và thu phóng. Kéo về bên trái để tải thêm lịch sử, từ 300 đến tối đa 1.000 nến.
- Trỏ vào nến để xem giá mở, cao nhất, thấp nhất, đóng cửa và phần trăm thay đổi so với giá đóng cửa nến trước.
- Giữ **Shift + kéo chuột** hoặc chọn biểu tượng thước rồi chạm hai điểm để đo biến động giá và thời gian. Nhấn **Esc** hoặc **×** để xóa phép đo.

## Chạy trên máy tính

Cài Node.js 24 trở lên. Mở PowerShell tại thư mục chứa `package.json` và chạy lần lượt các lệnh sau.

```powershell
npm ci
npm run build
npm start
```

Mở [localhost:3000](http://localhost:3000). Với database mới và chưa đặt `INITIAL_ADMIN_PASSWORD`, tài khoản mặc định là `admin`, mật khẩu `admin`. **Đổi mật khẩu trước khi công khai web.**

Mặc định dữ liệu nằm trong SQLite tại `./data`. Để thử riêng trên máy, dùng thư mục mới và không cấu hình Turso của bản đang chạy trên Railway.

## Vận hành 24/7

Máy chủ vẫn quét cảnh báo khi bạn đóng trình duyệt. Để chạy liên tục trên Railway và lưu dữ liệu bên ngoài bằng Turso, xem [hướng dẫn cấu hình và chuyển dữ liệu](TURSO.md).

**Công nghệ chính** — JavaScript, React 19, Node.js, WebSocket, React Flow, [Lightweight Charts™ © 2026 TradingView, Inc.](https://www.tradingview.com/), SQLite và Turso.
