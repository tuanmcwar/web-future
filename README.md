# Future 4.0.0-beta.24

## Thay đổi trong beta.24

- Biểu đồ nến và đường Basis có đánh dấu PUMP hiển thị thêm 1/3, 2/3 hoặc 3/3 bên cạnh nhãn PUMP. Xanh là BUY, đỏ là SELL. Dây nối dài 8px và có độ mờ 50%.
- Dùng tỷ lệ Long/Short của đúng lần báo và khung PUMP gốc. Khi đổi khung biểu đồ, tỷ lệ của tín hiệu giữ nguyên. Bỏ tick PUMP ẩn cả nhãn và tag. Chế độ Lúc cảnh báo chỉ hiện mốc đang xem.
- Khi mở lớp PUMP, các mốc còn thiếu trong lịch sử 7 ngày được xếp hàng tải bổ sung từ Binance. Chưa đủ điều kiện thì chỉ hiện nhãn PUMP. Không cần đổi cấu hình hay tạo bảng mới.

## Thay đổi trong beta.23

- Lịch sử Biến động giá hiển thị Long / Short của Toàn thị trường, Top · Tài khoản và Top · Vị thế. Các tỷ lệ trên 60% được in đậm. Tỷ lệ bằng 60% không tính.
- BUY màu xanh ứng với Long, SELL màu đỏ ứng với Short. Tag 3/3 hoặc 2/3 đếm số cột cùng hướng. Chỉ hiện 1/3 nếu Top · Vị thế vượt ngưỡng và không có đa số ngược hướng. Rê chuột lên tag để xem tỷ lệ và thời điểm.
- Mỗi PUMP dùng lần báo mới nhất của đúng coin và khung tương ứng. Tag điểm cùng cụm với PUMP, nối bằng nét dài 8px với opacity 50%. Menu chuột phải hiện ✓ và vô hiệu hóa nhóm đã thêm.
- Web quét tỷ lệ sau khi lưu cảnh báo, dùng cùng giới hạn truy vấn với Tìm kiếm. Chỉ lấy dữ liệu đúng mốc đóng nến. Các nguồn chưa có hiển thị — và được thử lại. Dữ liệu đã lấy được giữ nguyên. Khi nâng cấp, web bổ sung các mốc cũ trong lịch sử 7 ngày khi mở trang tương ứng và các mốc PUMP đang theo dõi nếu Binance còn dữ liệu.
- Order Book Basis gộp trạng thái quét và tạm dừng cùng hàng. Lịch sử Order Book chuyển ghi chú lên cạnh số mẫu. Khung hẹp tự xuống dòng khi cần.
- Giữ nguyên điều kiện cảnh báo giá, Telegram và giao dịch. Không cần biến môi trường hay bảng dữ liệu mới.

## Thay đổi trong beta.22

- Chart nến, biểu đồ đường Basis và Trade có thước đo % và Funding hiện tại. Nhấn thước rồi kéo để đo, nhấn Esc để bỏ phép đo. Trên Basis, phép đo dựa trên giá tại hai điểm kéo và số khoảng nến giữa chúng.
- Funding là dữ liệu hiện tại kể cả khi xem Lúc cảnh báo. Trade dùng môi trường DEMO hoặc REAL đang chọn. Các chart phân tích dùng thị trường Futures công khai. Đồng hồ chạy mỗi giây, Funding cập nhật mỗi 15 giây khi mở chart. Dấu gạch ngang khi không tải được hoặc đã qua kỳ.
- Danh sách theo dõi chỉ hiện BASIS, PUMP và MANUAL. Chart và Basis của Order Book bỏ dòng Tín hiệu và hai nút quản lý coin. Vẫn có thể gia hạn và xóa trong Lịch sử.
- Lịch sử Order Book gọn hơn, hiện số mẫu cạnh giá giữa. Tag ở giữa bản ghi sử dụng các cảnh báo còn lưu của cùng coin, cùng kỳ 15 phút. Không tính các mốc OB Basis đã tạm dừng.
- Không cần thêm biến môi trường hoặc thay đổi cấu trúc cơ sở dữ liệu.

## Thay đổi trong beta.21

- Cảnh báo có thêm tab Basis trước Volume cho biến động giá, Order Book Basis và Order Book. Bấm tên coin trong lịch sử để mở chi tiết.
- Chi tiết Order Book có Chart và Basis trước Tường ±5%. Khi có nhiều tag, Lúc cảnh báo dùng tín hiệu mới nhất trong các nhóm tương ứng. Nếu không có mốc đã lưu thì chỉ xem hiện tại. MANUAL không có bộ lọc cảnh báo.
- Basis mới mở Hiện tại, mặc định 50 nến 15m. Có thể chọn 20, 30, 50, 100. Từng nến có nhãn 10px. Trên màn hình hẹp, cuộn ngang để xem hết các nhãn.
- PUMP bật sẵn Basis và PUMP. Chênh lệch tuyệt đối từ 0,5% có chấm trắng, từ 5% có chấm đỏ. Coin có cả BASIS và PUMP dùng ngưỡng PUMP. Riêng BASIS dùng màu theo logic Recovery. Nét nối Futures và Index dày bằng nửa đường Index, opacity 40%. Đường đánh dấu tín hiệu có opacity 50%.
- Các tab Basis gốc vẫn dùng bố cục cũ. Biểu đồ mới cần dữ liệu Futures và Index từ Binance khi chưa có biểu đồ lưu sẵn. Không cần thay đổi biến môi trường hay chuyển đổi cơ sở dữ liệu.

## Thay đổi trong beta.20

- Trong Chart → Hiện tại, chọn các tín hiệu đã lưu của cùng coin trong 7 ngày qua. Các đường nét đứt có opacity 50%. Basis màu xanh da trời, OB Basis trắng, PUMP xanh lá và Basis Pump tím.
- Mở Basis Recovery sẽ bật Basis và OB Basis. Mở biến động giá sẽ bật PUMP và Basis. Mở OB Basis hoặc Basis Pump chỉ bật loại tương ứng.
- Chuyển khung nến vẫn giữ bộ lọc. Mốc trùng giờ dùng các nét màu xen kẽ. Khi thiếu chỗ, chart ẩn bớt nhãn để tránh chồng chữ. Kéo hoặc zoom để xem các mốc trong vùng nến đã tải, tối đa 1.000 nến.
- Lúc cảnh báo chỉ đánh dấu tín hiệu đang xem. Không cần thay đổi cấu hình hoặc dữ liệu khi nâng cấp.

## Thay đổi trong beta.19

- Đồng bộ độ rộng cột giữa các nhóm lịch sử Basis và Cảnh báo. Coin căn trái, số liệu và thao tác căn giữa.
- Điều kiện hiển thị Tăng hoặc Giảm. Tab giao dịch trong Cài đặt đổi tên thành Trade.
- Order Book có chấm trắng 6px tại điểm nối dây trên mỗi box, bên trái cho BASIS và bên phải cho PUMP.

## Thông báo trên sidebar

- Hộp thư lưu các tín hiệu mới trong 7 ngày kể từ mốc tín hiệu, theo loại đã bật ở **Cài đặt → Thông báo → Web**. Máy chủ vẫn ghi tin khi đóng trình duyệt. Không nhập lại cảnh báo trước khi nâng cấp, tin chỉ gửi Telegram hay thông báo giao dịch.
- Tìm theo coin, lọc loại tin, chuyển giữa Tất cả và Chưa đọc. Mỗi trang tối đa 20 tin, giờ Việt Nam. Chấm bên trái đổi trạng thái đọc. Nút **Đánh dấu tất cả đã đọc** áp dụng cho cả hộp thư, kể cả tin ngoài bộ lọc.
- Bấm tin để mở đúng thời điểm tín hiệu trong Basis, Cảnh báo hoặc Order Book. Đóng bằng × hoặc Esc để về danh sách. Khi lịch sử Order Book không còn, hộp thư vẫn hiển thị số liệu đã lưu.
- Dùng lại SQLite hoặc Turso hiện tại. Bảng web_inbox được tạo tự động, không cần biến môi trường mới. Không thay đổi lịch quét hay cách gửi Telegram.

## Thay đổi trong beta.17

- Cài đặt hiển thị đủ năm tab, tự chia hai hàng trên màn hình rộng tối đa 520px.
- Tab Chart của Cảnh báo và Basis mở ở Hiện tại · 15m. Bấm Lúc cảnh báo để xem lại tín hiệu. Biểu đồ đường trong tab Basis vẫn mở ở Lúc cảnh báo.

## Thay đổi trong beta.16

- Bấm BASIS để mở tín hiệu Basis gần nhất. Bấm PUMP để mở cảnh báo giá mới nhất theo khung trên tag. PUMP thêm thủ công tìm trong mọi khung. Nếu hết lịch sử 7 ngày, web hiện thông báo. MANUAL giữ nguyên.
- Bấm ORDERBOOK hoặc tên coin trong lịch sử Order Book Basis để mở Data → Lịch sử ở đúng kỳ, sau đó có thể chuyển sang Long/Short, Chart hoặc Volume. Chart mặc định Hiện tại, 15m. Rê chuột vào ORDERBOOK để xem hai mốc Snapshot và Average. Dữ liệu thiếu hoặc chưa lưu ở bản cũ hiện dấu —.
- TRADE chỉ hiện trên các coin đang theo dõi có vị thế hoặc Limit mở đang chờ của tài khoản Futures USDT đang chọn. Bấm để mở Trade đúng cặp. Web sử dụng bộ nhớ đệm chung với Trade. Khi xem tooltip vị thế, PnL được ước tính lại theo Mark Price mỗi 3 giây nếu có dữ liệu. Khi không cập nhật được giá, dùng PnL từ lần đồng bộ tài khoản gần nhất.
- Khi nâng cấp, giữ nguyên Turso hoặc thư mục data và TRADING_MASTER_KEY. Không cần thêm biến môi trường.

## Order Book và Trade

- **Order Book** chia ba vùng BASIS, MANUAL và PUMP theo tỷ lệ 35/30/35. Khi nâng cấp, bảng xếp lại các box cũ theo nhóm. Kéo box để lưu vị trí mới. Coin có nhiều nhóm chỉ xuất hiện một lần, theo nhóm BASIS hoặc PUMP được gắn trước.
- Nhấp phải vào box để thêm nhóm hoặc xóa coin. Nhấp phải vào dây để gỡ nhóm mà vẫn giữ coin và lịch sử. Gỡ dây PUMP sẽ gỡ mọi khung PUMP của coin đó. Khi không còn nhóm, coin về MANUAL.
- **Trade** có hộp xác nhận hủy phần lệnh còn chờ và đường ngang bám theo chuột. Web kiểm tra giới hạn đòn bẩy khi chọn cặp và kiểm tra lại trước khi mở lệnh. Nếu chưa đọc được giới hạn hoặc mức đã chọn vượt giới hạn, web dừng gửi lệnh và giữ nguyên lựa chọn.
- Giữ nguyên cơ sở dữ liệu và biến môi trường. Chạy `npm ci`, `npm run build` và `npm start` trong thư mục chứa server.js.

## Limit GTC và lịch sử giao dịch

- Cả DEMO và REAL dùng Limit GTC cho giá nhập tay hoặc giá đóng M15. Lệnh chưa khớp nằm trong Lệnh chờ. Hủy chỉ áp dụng cho phần chưa khớp. Market giữ nguyên.
- Máy chủ lưu kế hoạch vào SQLite hoặc Turso trước khi gửi Entry. Không cần mở tab Trade hay bật Telegram. Máy chủ kiểm tra khi có sự kiện khớp và định kỳ khoảng 5 giây. Khi khởi động lại, máy chủ đối soát theo mã lệnh, không gửi lại Entry.
- **TP/SL được gửi sau khi xác nhận khớp và kiểm tra vị thế.** Khi máy chủ dừng hoặc Binance mất kết nối, Entry trên sàn vẫn có thể khớp mà chưa có bảo vệ. Theo dõi trên Binance, nhất là khi cập nhật web. Nếu không xác nhận được một lệnh bảo vệ, web tra cứu mã lệnh và không tự gửi lại.
- Khi khớp từng phần, TP/SL Market đóng toàn bộ theo mức tính từ lần khớp đầu tiên được xác nhận. TP/SL Limit bảo vệ thêm phần tăng theo giá khớp trung bình lúc đó. Nếu tự đóng hoặc một mức bảo vệ khớp khi Entry còn chờ, phần Entry còn lại có thể mở lại vị thế. Hãy hủy phần chờ trước khi đóng và đối soát trước khi đổi tài khoản.
- Lịch sử tải riêng theo từng mã. Nếu có lỗi, mở Lịch sử lệnh hoặc Lịch sử vị thế để xem thông báo. Web giữ những mã đã tải, ghi chú dữ liệu cũ và thử lại sau khoảng 30 giây khi đang xem Trade.

## Multi-Assets và Single Asset

- DEMO và REAL tự nhận chế độ tài sản của tài khoản Binance. Web không thay đổi chế độ này. Tài khoản cần dùng One-way. Web chỉ quản lý hợp đồng vĩnh cửu USDT.
- Multi-Assets hiển thị tổng số dư, số dư khả dụng, ký quỹ và PnL mở của toàn tài khoản theo USD. Lệnh mới dùng CROSS. Nếu chưa xác minh được CROSS cho cặp đang chọn, web sẽ chặn mở lệnh.
- Phiếu lệnh và giới hạn vẫn theo USDT. Web ước tính số khả dụng theo chỉ số USDTUSD của Binance. Khi thiếu chỉ số, web dùng số khả dụng do Binance trả về cho USDT. Nếu thiếu cả hai, web chặn mở lệnh.
- Single Asset dùng số dư USDT và giữ lựa chọn CROSS hoặc ISOLATED đã lưu.
- Nâng cấp từ beta.8 không cần thêm biến môi trường. Giữ nguyên TRADING_MASTER_KEY và cơ sở dữ liệu. Sau khi khởi động lại, tải lại trang và vào Cài đặt → Trade để kiểm tra kết nối. Nếu lần lưu trước thất bại, nhập và lưu lại khóa đúng môi trường.

## Bảo mật · IP máy chủ

Khi Admin mở Cài đặt → Bảo mật, máy chủ hỏi ipify về IPv4 kết nối ra ngoài. Mục IP máy chủ nằm dưới danh sách thiết bị. Bấm biểu tượng sao chép để lấy IP hoặc Kiểm tra IP để cập nhật. Kết quả được dùng lại tối đa 5 giây. Tab trình duyệt lưu IP lần trước trong sessionStorage để báo thay đổi. Nếu truy vấn lỗi, địa chỉ cũ chỉ dùng để tham khảo. IP này có thể khác IP Binance nhận được. Tính năng không đổi cấu hình Binance và không cấp IP tĩnh.

## Binance Futures · Một tài khoản đang dùng

Trong **Cài đặt → Trade → Binance Futures**, chọn môi trường trước khi nhập API. Web dùng cùng một giao diện Trade cho hai môi trường.

| Ô Demo | Nơi nhận lệnh | Tag |
| --- | --- | --- |
| Đã tích | Binance Demo, tiền ảo | DEMO vàng |
| Bỏ tích | Binance Futures, tiền thật | REAL đỏ |

1. Nhập API Key và API Secret HMAC đúng môi trường, cùng mật khẩu Admin của web. Nếu đã lưu bộ khóa đó, để trống cả hai ô API để dùng lại.
2. **Kiểm tra kết nối** chỉ đọc thông tin từ môi trường đã chọn. Thay đổi checkbox sẽ xóa nội dung nhập tạm. Không gửi lệnh khi kiểm tra hoặc lưu khóa.
3. Bấm **Lưu tài khoản DEMO** hoặc **Lưu tài khoản REAL**. Web chỉ đổi tài khoản sau khi xác minh thành công. Tài khoản đang dùng được lưu trên máy chủ, áp dụng cho mọi phiên Admin và giữ qua lần khởi động lại. Kiểm tra tag trong Trade trước khi xác nhận. Các yêu cầu cũ có mã phiên tài khoản khác sẽ bị từ chối.
4. **Gỡ kết nối** xóa khóa của môi trường đang chọn. Gỡ bộ khóa đang dùng sẽ ngừng giao dịch cho đến khi lưu lại tài khoản. Đổi hoặc gỡ khóa không đóng vị thế, không hủy lệnh đã gửi và không tự chuyển sang bộ khóa khác.

**REAL có thể gửi lệnh tiền thật ngay sau khi lưu.** Không cần LIVE_TRADING_ENABLED hay mở khóa định kỳ. REAL luôn có bước xác nhận từng lệnh. Mọi phiên Admin đang đăng nhập, kể cả phiên được ghi nhớ, có quyền sử dụng tài khoản đang chọn. Đăng xuất các thiết bị không còn dùng.

## Cập nhật từ beta.5

- Sao lưu database và giữ nguyên cấu hình Turso hoặc thư mục SQLite. Giữ nguyên TRADING_MASTER_KEY hiện có. Chỉ chạy một tiến trình. ZIP đã build sẵn, dùng Node.js 24, chạy `npm ci` và `npm start`. Chạy `npm run build` sau khi sửa giao diện và `npm test` để kiểm thử.
- Các bộ khóa DEMO và REAL đã mã hóa vẫn lưu riêng. Lần đầu nâng cấp chưa chọn tài khoản. Chọn đúng ô Demo rồi lưu một lần. Không tự động kích hoạt REAL. Giao dịch mô phỏng cũ vẫn nằm trong bảng paper_orders, ngừng xử lý và không gửi lên sàn.
- Nếu cài mới, đổi mật khẩu Admin mặc định. Tạo TRADING_MASTER_KEY bằng lệnh dưới đây trên máy cá nhân. Đặt kết quả 64 ký tự hex vào biến môi trường máy chủ. Không đưa khóa vào Git hoặc gửi qua chat.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Dùng HTTPS khi triển khai công khai. Dùng khóa riêng có giới hạn IP, quyền đọc và Futures, không cấp quyền rút tiền. Hỗ trợ One-way với Single Asset hoặc Multi-Assets và hợp đồng vĩnh cửu USDT. Tránh thao tác đồng thời trên cùng tài khoản từ nơi khác.

## Trade · Chức năng và giới hạn

- Tab Trade lấy nến, số dư, lệnh, vị thế, lịch sử, phí và Funding từ môi trường đang chọn. Biểu đồ mặc định M15. Entry có giá đóng M15 trước lúc chọn coin, nhập giá và Market.
- Cài đặt Telegram Trade áp dụng cho cả hai môi trường. Tin có tên môi trường. Bật trước khi đặt lệnh để theo dõi TP/SL do web tạo. Máy chủ kiểm tra lần lượt các lệnh bảo vệ của tài khoản đang chọn. Khi chuyển tài khoản, kiểm tra thông báo của tài khoản cũ tạm dừng cho đến khi chọn lại đúng khóa. Nếu API gián đoạn, cần đối chiếu trực tiếp trên Binance.
- Trước khi vào lệnh, web có thể đổi chế độ ký quỹ và đòn bẩy của mã trên sàn. Thay đổi này có thể còn hiệu lực kể cả khi Entry thất bại. Không mở chồng vị thế cùng mã. Khối lượng làm tròn xuống theo bước sàn, giá làm tròn theo tick. Giá Market thực tế có thể khác giá xem trước.
- Entry Market hoặc Limit GTC. Lệnh chờ cho hủy Limit thường không có cờ reduceOnly. Web không tự hủy lệnh ngoài khi đóng.
- **Entry và bảo vệ là các yêu cầu riêng.** Khi nhận được kết quả khớp, web gửi SL rồi TP theo giá khớp trung bình. Cả hai kích hoạt theo Mark Price. Market dùng closePosition. Limit dùng reduceOnly với giá đặt bằng mức kích hoạt, có thể không khớp. Lỗi mạng, dừng máy chủ hoặc sàn từ chối có thể khiến vị thế thiếu bảo vệ. Kiểm tra ngay trên Binance. Nếu chưa rõ kết quả, không gửi lại trước khi kiểm tra.
- Đóng tay gửi Market reduceOnly. Sửa TP/SL tạo cặp mới trước khi hủy cặp cũ do web tạo. Nếu lỗi có thể còn lệnh trùng. Sau khi tự khớp một nhánh, kiểm tra và hủy nhánh còn lại trên sàn trước khi mở lại. Web đọc cả lệnh điều kiện ngoài web có chiều đóng phù hợp, closePosition hoặc reduceOnly và ước tính TP từ lệnh Limit giảm vị thế có giá có lợi so với Entry. Kiểm tra mức và khối lượng trực tiếp trên sàn, nhất là khi lệnh đã kích hoạt hoặc có nhiều mức. Lệnh ngoài web cần sửa trên Binance. Phiên REAL có thể đóng cả vị thế trên tài khoản được mở ngoài web.
- Khi đang xem, giao diện hỏi máy chủ mỗi 6 giây. WebSocket riêng báo thay đổi để máy chủ tải lại dữ liệu. Khi không có sự kiện, máy chủ tái dùng dữ liệu tối đa 25 giây (12 giây khi mất WebSocket). Khi mất đồng bộ, chart và mã đang chọn được giữ lại, giao dịch tạm dừng. Khi gặp -1003, Trade giãn yêu cầu theo giới hạn Binance và không tự gửi lại lệnh. Lịch sử lấy tối đa 6 ngày, 12 mã có vị thế hoặc phát sinh thu nhập, tự chia khoảng thời gian nếu một lượt trả về đủ 1.000 bản ghi, tối đa 8 khoảng con cho mỗi truy vấn. Lịch sử lệnh hiện từng lượt khớp. Lịch sử vị thế ghép từ khi mở đến khi khối lượng về 0, kể cả nhiều lần đóng. Đảo chiều trong một lần khớp hoặc thiếu phần mở có thể làm thiếu vị thế trong lịch sử.
- Cột Funding & Phí hiển thị Funding có dấu và phí vào khi còn mở. Khi đóng hết, **PnL Tổng = PnL thực hiện + Funding nhận − Funding trả − phí tất cả lượt vào và ra** của vị thế đó. Dấu — nếu thiếu dữ liệu hoặc phí ngoài USDT. Số liệu có thể thay đổi khi Binance cập nhật. Đối chiếu trực tiếp với sàn.


## Cài đặt → Giao diện

Chọn Tự động để dùng vàng khi bật Tết và tím trong các trường hợp còn lại. Có thể chọn cố định Tím nguyên bản, Vàng Tết, Xanh da trời, Bình minh hoặc Hoàng hôn độc lập với hiệu ứng. Để thêm màu, thêm một dòng vào themes trong `src/shared/themes.js` gồm tên, màu chủ đạo, nền trang, nền hộp và màu chữ, rồi chạy `npm run build`. Các sắc độ phụ và màu biểu đồ lấy từ cùng bảng màu.

Chọn một trong ba hiệu ứng nền hoặc bỏ tích để tắt. Mặc định tắt. Web tự lưu theo tài khoản và giữ hiệu ứng khi chuyển qua các mục sidebar.

| Hiệu ứng | Nội dung |
| --- | --- |
| SNOW | Tuyết trắng lớn nhỏ rơi nhẹ theo gió. |
| NOEL | Tuyết, hộp quà, trái châu và cây thông mini. |
| TẾT | Chế độ Tự động dùng vàng kim, hoa mai và lì xì lớn hơn 50%, hoa đào giữ nguyên. Pháo hoa rộng gấp đôi, bắn ngẫu nhiên mỗi 2–4 giây. |

Hiệu ứng nằm sau các hộp nội dung nên có thể bị che khi màn hình có nhiều dữ liệu. Hoạt ảnh chạy trên trình duyệt và tạm dừng khi tab bị ẩn. Việc quét cảnh báo trên máy chủ vẫn tiếp tục.

Khi nâng cấp từ 3.5.4, giữ nguyên biến Railway và database. Cập nhật cả mã máy chủ và giao diện để lưu được lựa chọn mới.

## Order Book

Trên thẻ Order Book, thanh giữa Imbalance hiện tại và lịch sử hiển thị tỷ trọng giá trị lệnh chờ trong vùng ±5%. Phần xanh là tỷ lệ mua, phần đỏ là tỷ lệ bán. Khi một phần quá hẹp, số phần trăm dịch vào trong để vẫn đọc được.

## Thứ tự tab từ 3.5.2

Chi tiết Order Book mở mặc định ở tab **Lịch sử**. Các tab tiếp theo là Long/Short, Tường ±5%, Tường ±10% và Volume.

## Order Book · Cập nhật từ 3.5.0

Khi trạng thái là Live và Imbalance hiện tại trái dấu với lúc lưu, vệt LED đỏ rộng 3px chạy theo chiều kim đồng hồ quanh thẻ. Mỗi vòng kéo dài 2 giây, vệt sáng chiếm 30% chu vi. Chỉ số TB 15 phút chỉ dùng để tham khảo. Viền tắt khi cùng dấu, bằng 0, thiếu dữ liệu hoặc mất kết nối. Nếu thiết bị bật giảm chuyển động, viền đỏ đứng yên. Hiệu ứng này không gửi thông báo và không thay đổi điều kiện cảnh báo trên máy chủ.

## Nâng cấp từ 3.4.0

- Giữ nguyên biến môi trường Railway và database. Không cần nhập lại dữ liệu. Khi tự cài đặt, chạy npm ci rồi npm run build và npm start.
- Basis Recovery và Basis Pump mở tab Basis với biểu đồ đường. Chọn Chart để xem nến như trong Cảnh báo → Biến động giá. Các tab dùng chung kiểu gạch chân.
- Chart luôn mở ở 15m. Có thể chuyển sang 1m, 5m, 15m, 1h hoặc 4h. Giá và Vol phía trên giữ theo khung tín hiệu gốc. Di chuột lên nến để xem OHLC và mức thay đổi so với giá đóng cửa nến trước. Màu chữ theo màu nến.
- Lúc cảnh báo chỉ lấy dữ liệu đến thời điểm báo. Nếu nến chưa đóng, phần đã qua được tổng hợp từ nến 1m. Vạch tím nằm đúng giờ báo, ví dụ 09:00 trên M15 nằm ngay sau nến 08:45. Hiện tại dùng WebSocket Binance và REST dự phòng. Nếu tín hiệu đã nằm ngoài vùng hiển thị, chọn Lúc cảnh báo.
- Nhấn vào biểu đồ để kéo và thu phóng, nhấn ra ngoài để cuộn trang. Tải ban đầu 300 nến, kéo gần đầu lịch sử để tải đến 600, 900 rồi tối đa 1.000 nếu sàn có đủ dữ liệu. Đóng Chart sẽ dừng kết nối riêng của biểu đồ. Không lưu nến này vào Turso.
- Giữ Shift và kéo hoặc chọn thước rồi kéo hay chạm hai điểm để đo. Kết quả gồm phần trăm, mức chênh giá, số khoảng nến, thời gian và khối lượng USDT. Khối lượng tính từ nến sớm hơn đến trước nến muộn hơn. Nếu đo trong một nến thì dùng khối lượng nến đó. Nhấn × hoặc Esc để xóa.

## Các thay đổi của 3.4.0

- Giữ nguyên database, biến Railway và một replica. Chạy npm ci rồi npm run build nếu tự cài đặt. Dockerfile đã có hai bước này. Turso và SQLite tự bổ sung bảng coin_tags, không cần nhập lại.
- Data dùng Long/Short và Lịch sử Order Book giống Basis. Volume dùng dữ liệu hiện tại của 7 sàn. Biểu đồ dùng [TradingView Lightweight Charts™](https://www.tradingview.com/) © 2026 TradingView, Inc. với giấy phép Apache 2.0 đi kèm.
- Thẻ Order Book hiển thị BASIS xanh da trời, PUMP kèm khung phát tín hiệu xanh lá và MANUAL xám bạc khi bấm thêm thủ công. Một coin có thể có nhiều tag. Mỗi tag chỉ hiện một lần và giữ nguyên khi đổi cấu hình. Xóa hoặc hết hạn sẽ xóa tag. Coin cũ chưa lưu nguồn sẽ không có nhãn cho đến tín hiệu mới. Nhấn thẻ để xem thời gian còn lại và gia hạn.
- Bỏ tùy chọn bỏ qua đăng nhập localhost. Thu hồi phiên tự động không dùng mật khẩu cũ, giữ các phiên đăng nhập thông thường và ghi nhớ 7/30/90 ngày.

## Cập nhật từ 3.2.0

- Giữ nguyên biến môi trường và database hiện tại. Khi khởi động, Future tự tạo bảng user_preferences nếu chưa có. Không chạy lại công cụ nhập dữ liệu khi đã dùng Turso.
- Admin có thể cấu hình thông báo Telegram và Web trên tên miền HTTPS đã cấu hình. Nếu vẫn dùng admin/admin, hãy đổi mật khẩu trước khi cập nhật để tránh người khác đổi kênh nhận tin.
- Top 5/10, khung Long/Short và bộ lọc Tìm kiếm lưu theo tài khoản. Khi tài khoản chưa có một tùy chọn, trình duyệt có giá trị cũ sẽ bổ sung lần đầu. Hãy mở thiết bị có cài đặt muốn giữ trước. Các thiết bị trên cùng máy chủ cập nhật khi đăng nhập, tải lại hoặc kiểm tra phiên sau khoảng 30 giây.
- Chiều rộng bảng, thu gọn sidebar và vị trí khung nhìn vẫn riêng theo trình duyệt. Ghi nhớ đăng nhập giữ nguyên 7, 30 hoặc 90 ngày trên từng thiết bị.


**Railway không cần Volume** khi dùng Turso. Xem [hướng dẫn Turso](TURSO.md) trước khi deploy, nhất là khi cần chuyển dữ liệu từ SQLite. Các ghi chú về Volume ở phiên bản cũ chỉ áp dụng khi lưu SQLite trên đĩa.

Theo dõi sổ lệnh Binance USDⓈ-M Perpetual bằng USDT. Không cần API Key. Order Book sử dụng dữ liệu công khai. Tab Trade gửi lệnh tới môi trường Binance đã lưu.

## Chuyển coin nhanh trong Order Book

- Nhấn thẻ coin để mở chi tiết. Trên máy tính, thẻ đã chọn nằm giữa vùng bên trái rộng khoảng 360px. Các thẻ khác tạm ẩn. Trên màn hình hẹp, thẻ thu nhỏ để nhường chỗ cho dữ liệu. Trên điện thoại, bảng chi tiết chiếm toàn chiều rộng.
- Nhấn tên coin trên đầu bảng để xem danh sách đang theo dõi. Gõ một phần mã, ví dụ `sushi`, hoặc dùng phím ↑ ↓ và Enter. Coin hiện tại có dấu ✓. Nhấn Esc để đóng danh sách. Nút sao chép bên cạnh hoạt động riêng.
- Đổi coin vẫn giữ tab, Top 5/10 và khung thời gian đang xem. Lịch sử của coin mới bắt đầu từ trang 1. Nút Gia hạn và Xóa áp dụng cho coin đang hiện trên tiêu đề.
- Khi mở chi tiết, các thẻ được giữ nguyên tọa độ. Đóng bảng bằng nút × hoặc Esc để trở về vị trí và mức zoom ban đầu. Muốn kéo di chuyển các thẻ, hãy đóng bảng chi tiết trước.
- Bản 3.1 dùng chiều rộng mặc định mới cho Order Book. Kéo cạnh trái để lưu chiều rộng riêng trên trình duyệt này. Nhấp đúp cạnh trái để trở về chế độ tự động. Các cài đặt chiều rộng của Basis và Tìm kiếm vẫn giữ nguyên.

## Nâng cấp SQLite cục bộ từ 3.1.0 hoặc cũ hơn

1. Dừng máy chủ cũ bằng Ctrl+C. Sao lưu cả thư mục `data` sau khi máy chủ đã dừng.
2. Giải nén bản mới vào một thư mục riêng để dễ quay lại bản cũ. Nếu trước đây dùng đường dẫn mặc định, sao chép thư mục `data` cũ vào cạnh `server.js` mới. Nếu đã đặt `DATA_DIR`, giữ đường dẫn đến đúng thư mục dữ liệu cũ. Với Railway, giữ nguyên Volume gắn ở `/data`.
3. Mở Terminal trong thư mục có `package.json`. Chạy `npm ci` rồi `npm start` bằng Node.js 24. Trên Windows có thể mở `START-WINDOWS.bat`. Nếu dùng Task Scheduler, cập nhật thư mục khởi chạy khi đổi vị trí dự án.
4. Mở lại đúng địa chỉ và cổng cũ, nhấn Ctrl+F5 và kiểm tra danh sách coin, lịch sử, cài đặt. Tránh chạy hai máy chủ cùng ghi vào một kho dữ liệu.

Bản 3.2.0 giữ đường dẫn SQLite, cấu trúc tài khoản và các điều kiện quét. Các tệp trong `public` đã được build. Chỉ cần chạy `npm run build` sau khi sửa giao diện. Với bản 3.2.0, ưu tiên hướng dẫn nâng cấp này khi đọc ghi chú của các phiên bản cũ bên dưới.

Order Book giữ nền rõ khi mở chi tiết. Basis và Tìm kiếm giữ lớp nền mờ 5px. Các bảng vẫn kéo được bằng cạnh trái, nhấp đúp để đặt lại.

## Đăng nhập Future B+

- Chạy bằng Node.js 24 trở lên. Bản B+ có một tài khoản Administrator. Lần đầu tại http://localhost:3000 dùng tên đăng nhập `admin` và mật khẩu `admin`. Nếu chưa đặt INITIAL_ADMIN_PASSWORD, mật khẩu mặc định cũng dùng được qua HTTPS. Hãy đặt mật khẩu riêng trước khi công khai. Vào **Cài đặt → Bảo mật** để đổi ngay. Không có chức năng đăng ký.
- Nếu đang dùng bản 1.14.0, dừng server cũ và sao lưu nguyên thư mục data. Giải nén đè code mới vào thư mục có server.js. Không xóa data. Nếu dùng DATA_DIR riêng, giữ đúng đường dẫn cũ. Sau khi nâng cấp, chương trình vẫn áp dụng quy tắc hết hạn coin 12 giờ và dọn lịch sử cảnh báo 7 ngày.
- Cài đặt → Tài khoản cho phép đổi tên hiển thị. Tên đăng nhập admin, quyền và ID chỉ đọc.
- Cài đặt → Bảo mật cho phép chọn ghi nhớ 7, 30 hoặc 90 ngày. Mặc định 30, áp dụng khi đăng nhập lần sau và đánh dấu Ghi nhớ. Nếu bỏ đánh dấu, cookie theo phiên trình duyệt, tối đa 12 giờ. Mỗi hồ sơ trình duyệt có một phiên, có thể dùng đồng thời. Tên thiết bị được suy ra từ trình duyệt.
- Mục Thiết bị cho phép đăng xuất một phiên khác hoặc tất cả. Các tab dùng chung cookie. Khi đăng xuất, phần quét và gửi Telegram tiếp tục nếu Node.js chạy và máy có mạng.
- Quên mật khẩu, mở PowerShell ở thư mục có server.js và chạy `npm run reset-password`. Nhập ẩn hai lần mật khẩu mới dài 12–128 ký tự. Dùng đúng DATA_DIR của máy chủ. Đổi hoặc đặt lại mật khẩu thu hồi tất cả phiên. Không chia sẻ thư mục data.
- Kho dữ liệu tách theo user_id ở cấp tệp SQLite. Admin ID 1 tiếp quản trực tiếp data/depth.sqlite. Các kho bổ sung dùng tệp user-ID.sqlite riêng. Giao diện và máy chủ hiện chỉ phục vụ ID 1. Chưa mở đăng ký hay tạo User thứ hai. Các luồng giá công khai được chia sẻ khi cùng mã, cùng khung và danh sách đăng ký. Tùy chọn trình duyệt cũ chuyển vào không gian của ID 1 khi được đọc.

## Cài đặt → Thông báo

- **Telegram** và **Web** có công tắc, danh sách 6 loại và nút Lưu riêng. Mặc định chọn hết. Nâng cấp giữ token, kênh, số nến và trạng thái bật/tắt. Bỏ chọn một loại vẫn quét và lưu lịch sử. Các tin Telegram thuộc loại vừa bỏ chọn chưa gửi sẽ được loại khỏi hàng đợi.
- **Web** có 4 vị trí, 3 kích thước, độ hiển thị 30–100%, giới hạn 1–10 thông báo đồng thời và màu viền từng loại. Bật hoặc tắt gộp theo kỳ, tên coin, tạm dừng khi rê chuột và nhấp để mở nhóm.
- Mặc định tự đóng sau 10 giây. Nếu chọn Không tự đóng, bấm × để nhường chỗ cho thông báo tiếp theo. Xem thử dùng dữ liệu mẫu, không gửi Telegram. Đóng tất cả mẫu trước khi lưu nếu mẫu che nút Lưu.
- Ảnh Recovery trong Telegram hiển thị từng giờ đóng nến theo giờ Việt Nam, lưới ngang và dọc. Phần trăm Basis nằm giữa Futures và Index. Mốc giờ tròn in đậm, tín hiệu màu xanh. Áp dụng cho 20, 30, 50 và 100 nến.
 
### Kết nối Telegram

1. Đăng nhập Admin trên localhost hoặc tên miền HTTPS rồi mở Cài đặt → Thông báo → Telegram.
2. Tạo bot với @BotFather qua /newbot. Thêm bot làm quản trị viên kênh và cấp quyền đăng bài.
3. Nhập Bot Token và @username của kênh công khai hoặc ID dạng -100… của kênh riêng. Chọn số nến 20, 30, 50 hoặc 100. Mặc định 30.
4. Lưu cài đặt, bấm **Gửi thử**. Sau khi nhận tin, bật Telegram và lưu lại. Thông báo nổi trên web bật riêng. Không có MP3 hay thông báo Windows.
5. Bot gửi một tin cho từng mã và từng loại tín hiệu mới, gồm giá, đảo chiều BUY, đảo chiều SELL, Basis Pump và Basis Recovery. Recovery dùng ảnh kết thúc tại tín hiệu, có thể ít nến hơn nếu lịch sử ngắn. Hai nút sao chép mã thường và mã có .P.
6. Có thể đóng trình duyệt. Cần giữ máy thức, Node.js chạy và có mạng. Khi tắt Telegram, các tin đang đợi sẽ tạm dừng, tín hiệu mới chỉ lưu lịch sử và thông báo web nếu bật. Khi bật lại, tin đang chờ tiếp tục gửi. Tin lỗi được thử lại có giãn cách. Khi mất phản hồi sau lúc Telegram nhận tin, lần thử lại có thể tạo bản trùng.
7. Token lưu dạng văn bản trong database đang dùng, không trả về giao diện. Không chia sẻ thư mục data hoặc bản sao có token. Chỉ nhập token trên máy của bạn.
8. Nhấp vào thông báo nổi để mở nhóm tín hiệu. Bảng Long/Short in đậm từng bên trên 60%. Hai nút Đến tín hiệu và Về mới nhất ở trước dòng mốc tín hiệu.

## Basis → Data

Bấm vào mã coin trong Basis Recovery hoặc Basis Pump, chọn Data. Cả hai bảng mở ở trang mới nhất, 10 dòng mỗi trang. Dùng **Đến tín hiệu** để đến trang có dòng màu tím, **Về mới nhất** để trở lại trang 1. Nút không khả dụng khi đã ở đúng trang hoặc không có bản ghi tương ứng.

- **Long/Short** mặc định 15m, có thể chọn 5m, 15m, 30m, 1H hoặc 4H. Ba ô trên cùng luôn là mốc mới nhất. Bảng tự tải dữ liệu Binance đến mốc tín hiệu trong lịch sử cảnh báo 7 ngày và làm mới sau 30 giây. Dòng tô màu chủ đề khớp thời gian tín hiệu hoặc mốc gần nhất trước đó nếu không trùng. Xem thời gian thực tế ở dòng chú thích. Dấu gạch ngang cho biết nguồn thiếu dữ liệu. Có thể xem khi coin không còn trong Order Book.
- **Lịch sử** dùng chung bản ghi Order Book ±5% và Average 15 phút. Dòng tô màu chủ đề thuộc cùng kỳ 15 phút bắt đầu vào mốc tín hiệu. Giờ trên thẻ là thời điểm bản ghi thực tế, có thể trễ hơn khi coin vừa được thêm. Nếu không có bản ghi trong kỳ này, không chọn thay bằng kỳ khác.
- **Gia hạn 12h** tính lại thời hạn từ bây giờ và giữ dữ liệu cũ. Hai cảnh báo khác nhau của cùng mã dùng chung lịch sử nếu theo dõi liên tục. Xóa hoặc hết hạn sẽ xóa lịch sử Order Book của mã đó. Thêm lại bắt đầu lịch sử mới. Không có bản sao riêng trong Basis.

## Giao diện 1.13.0

- Chi tiết Basis Recovery và Basis Pump mặc định mở Chart. Các chỉ số nằm giữa bộ chọn thời điểm và số nến khi đủ chiều rộng. Tab Data gồm Long/Short và Lịch sử.

- Bảng Basis, Cảnh báo và Tìm kiếm chiếm 95% chiều rộng vùng nội dung sau khi trừ thanh bên. Mỗi bên chừa 2,5%.

- Kéo cạnh trái bảng chi tiết Order Book, Tìm kiếm hoặc Basis để đổi chiều rộng. Nhấp đúp cạnh trái để trở về mặc định. Order Book nhớ chiều rộng đã chọn. Mở hoặc đóng chi tiết không đổi trạng thái thanh bên. Thu hoặc mở thanh bên vẫn giữ chi tiết đang xem. Các bảng chi tiết cách mép trên 10px và sát mép phải, mép dưới. Basis và Tìm kiếm mặc định cách thanh bên 10px. Order Book dùng lề nội dung 2% cho cả năm tab. Nếu bạn kéo thu hẹp, trình duyệt nhớ khoảng cách bổ sung riêng cho từng bảng và từng tài khoản. Trên điện thoại, Order Book chiếm toàn chiều rộng. Basis và Tìm kiếm chừa 10px bên trái.
- Bấm vào biểu đồ để bật thu phóng bằng con lăn. Bấm ra ngoài để cuộn trang. Ctrl và con lăn vẫn điều chỉnh mức thu phóng của trình duyệt.
- Biểu đồ tự dùng chiều cao còn lại. Các đường nét đứt đỏ và xanh luôn có nhãn Basis. Nếu nhiều nhãn quá sát nhau, phóng to để xem rõ.

## Basis · Pump và Recovery
 
Mở Basis sẽ vào Recovery trước. Trong hộp xóa coin, Enter xác nhận xóa, Esc hoặc nhấn bên ngoài để hủy.

Hai tab mặc định bật, dùng chung dữ liệu USDT Perpetual khung 15 phút. Máy chủ cần chạy liên tục, có thể đóng trình duyệt. Khi khởi động, máy chủ kiểm tra mốc vừa đóng gần nhất. Không phát lại các mốc cũ trong thời gian tắt máy.

- WebSocket nhận nến Futures đã đóng. Từ giây thứ 10 sau mốc đóng, máy chủ lần lượt lấy Index Price Klines qua REST và bổ sung nến Futures thiếu. Quá trình quét toàn thị trường cần thêm thời gian. Nếu bị giới hạn hoặc lỗi, máy chủ chờ và thử lại trong kỳ. Kiểm tra tiến độ trên mỗi tab.
- Basis = (Close Futures − Close Index) / Close Index × 100. Hai giá phải cùng kỳ. Không dùng Mark Price thay Index.
- Pump chỉ xét hai nến cùng dấu, khác 0. Nếu cả hai dương thì Δ Basis ≥ 5 điểm phần trăm, cả hai âm thì Δ Basis ≤ −5 điểm phần trăm. Nhập độ lớn dương cho từng hướng. Có thể báo liên tiếp.
- Recovery mặc định yêu cầu ít nhất hai nến liền trước ≤ −2%, nến hiện tại trên −2% và không quá 0%, Close Futures tăng ít nhất 3% từ Close thấp nhất trong 20 nến gồm nến tín hiệu. Chuỗi cũ kết thúc khi thoát vùng kích hoạt kể cả khi mức tăng chưa đạt. Số nến liên tiếp và đáy tính trên tối đa 100 nến trước tín hiệu. Có thể sửa năm trường và lưu riêng.
- Mỗi tín hiệu mới thêm coin hoặc gia hạn 12 giờ từ thời điểm ghi nhận. Giữ lịch sử Order Book khi gia hạn. Nếu đã đủ 50 coin, cảnh báo vẫn lưu, có thể thêm lại thủ công sau khi có chỗ. Xóa coin không xóa cảnh báo. Lịch sử và biểu đồ tín hiệu được lưu 7 ngày trong SQLite.
- Nhấn tên coin để xem biểu đồ. Lúc cảnh báo dùng dữ liệu đã lưu. Hiện tại có điểm vàng cho nến chưa đóng, dùng WebSocket và dự phòng REST. Mặc định 30 nến. Chọn nhanh 20, 30, 50 hoặc 100 nến. Bấm biểu đồ để bật viền tím rồi cuộn tại con trỏ hoặc chụm hai ngón để thu phóng, kéo để di chuyển, nhấp đúp để về 30 nến. Số nến thực tế có thể ít hơn nếu mới niêm yết hoặc thiếu dữ liệu. Trục thời gian ghi giờ mở nến Việt Nam, tiêu đề ghi giờ đóng nến tín hiệu. Không có Funding Rate.

## Thay đổi trong bản 1.10.2

- Trên máy tính, nút **+ Add** vẫn hiện cạnh cụm thu phóng khi mở chi tiết. Nhập BTC rồi nhấn Enter để thêm BTCUSDT.
- Hộp xác nhận **Xóa BTCUSDT?** dùng chung cho bảng chi tiết và các tab cảnh báo. Nhấn Esc để hủy. Xóa coin sẽ xóa lịch sử Order Book của coin đó và giữ lịch sử cảnh báo.
- Đã bỏ tab Dòng tiền. Cảnh báo giá vẫn hiển thị Buy / Sell và Delta/Vol.

## 1. Windows

1. Cài [Node.js 24.x](https://nodejs.org/) bản Windows Installer kèm npm. Nếu máy đang dùng Node 24, bỏ qua bước này.
2. Giải nén ZIP vào thư mục có quyền ghi, ví dụ Desktop. Mở thư mục chứa package.json.
3. Nhấp đúp **START-WINDOWS.bat**. Lần đầu cần mạng để tải thư viện. Khi cửa sổ hiện Dashboard, vào [http://127.0.0.1:3000](http://127.0.0.1:3000).
4. Giữ cửa sổ lệnh chạy. Bạn có thể đóng tab trình duyệt. Nhấn Ctrl+C để dừng. Khi máy ngủ hoặc tắt, server dừng lấy dữ liệu.

Nếu thích chạy bằng PowerShell, mở Terminal tại thư mục chứa package.json và chạy từng dòng.

```powershell
node -v
npm.cmd ci
npm.cmd test
npm.cmd start
```

Lần sau chỉ cần npm.cmd start. Không cần tạo .env. Nếu cổng 3000 đang bận, chạy hai dòng sau và mở http://127.0.0.1:3100.

```powershell
$env:PORT="3100"
npm.cmd start
```

## 2. Cách dùng

- Bấm **＋ Add** bên phải nút vừa khung ở góc dưới bên trái, gõ bmt, BMTUSDT hoặc BMTUSDT.P rồi Enter. Mỗi lần thêm một mã. Hệ thống kiểm tra trên Binance và chặn mã trùng. Bản này giới hạn 50 coin để kiểm soát tải.
- Giữ chuột kéo thẻ để đổi vị trí. Kéo nền để di chuyển, lăn chuột để zoom. Nút vừa khung ở góc trái dưới giúp tìm lại các thẻ nằm ngoài màn hình.
- Bấm thẻ để mở bảng bên phải. Trên điện thoại bảng mở toàn màn hình. Bấm × hoặc Esc để đóng. Có thể cuộn ngang bảng nếu màn hình hẹp.
- **Tường ±5%** và **Tường ±10%** dùng chung sổ lệnh. Chọn Top 5 hoặc Top 10 để xem các mức giá có giá trị USDT lớn nhất mỗi bên, xếp theo giá giảm dần. Trình duyệt ghi nhớ lựa chọn này. Tab ±10% tính từ giá giữa ra cả hai phía, bao gồm cả vùng ±5%. Ô coin và lịch sử vẫn dùng ±5%. Màu đỏ nằm trên, xanh nằm dưới. Một mức giá có thể gộp nhiều lệnh.
- **Lịch sử** lưu khi có dữ liệu đầu tiên, rồi theo mốc phút 00, 15, 30, 45 giờ Việt Nam. Mỗi khoảng 15 phút lưu tối đa một lần. Bản mới nhất ở trên, 10 bản ghi mỗi trang. Cuối danh sách có nút Trước và Sau ngay trên hàng Gia hạn và Xóa coin. Nếu mất kết nối, chương trình lưu khi có dữ liệu trở lại, ghi đúng giờ lấy được và bỏ qua các khoảng đã mất.
- **Gia hạn 12h** đặt hạn mới bằng giờ nhấn + 12 giờ, giữ lịch sử. Ví dụ bấm lúc 16:01 thì hết hạn 04:01 hôm sau. **Xóa coin** hỏi xác nhận rồi xóa cả lịch sử.
- Hết hạn tự xóa thẻ và lịch sử. Khi server tắt, đồng hồ vẫn tính. Lúc khởi động lại ứng dụng xóa coin đã hết hạn trước khi hiển thị.

## 3. Railway chạy liên tục

Mặc định Future chỉ cho phép truy cập nội bộ. Để chạy từ xa, cần HTTPS qua reverse proxy tin cậy. Chỉ cho phép proxy truy cập cổng Node, giữ nguyên Host và đặt X-Forwarded-Proto thành https. Đặt PUBLIC_ORIGIN bằng đúng địa chỉ công khai dạng https://ten-mien, không thêm dấu / cuối. Khi đặt PUBLIC_ORIGIN, cần truy cập qua đúng tên miền HTTPS. Admin có thể xem cấu hình, lưu và gửi thử Telegram. Không công khai máy chủ còn mật khẩu ban đầu.

1. Tạo repo GitHub. Đưa **nội dung bên trong** thư mục giải nén lên nhánh main. Dockerfile, package.json, package-lock.json, server.js và các thư mục src, scripts, tests, public phải nằm ngay tại gốc repo. Không tải nguyên file ZIP, node_modules hoặc data lên Git.
2. Trên Railway, tạo project từ GitHub Repo và chọn repo. Nếu Railway hỏi thư mục gốc, chọn thư mục có Dockerfile. Dockerfile đã cài Node 24, build React và khởi động server. Để trống phần ghi đè lệnh build và start.
3. Nếu dùng Turso, xem [TURSO.md](TURSO.md) để cấu hình biến môi trường, nhập dữ liệu và kiểm tra hoạt động. Nếu dùng SQLite trên Railway, chọn DATABASE_TYPE=sqlite và duy trì Volume ở /data.
4. Cấu hình PUBLIC_ORIGIN bằng đúng địa chỉ HTTPS công khai. Dùng cổng PORT của Railway. Chạy một replica. Kiểm tra /health và trạng thái Live của từng thẻ sau khi đăng nhập.

Tài liệu [Railway Volumes](https://docs.railway.com/volumes) và [Binance Futures](https://developers.binance.com/en/docs/catalog).

## 4. Cách tính và trạng thái

- Giá giữa = (bid cao nhất + ask thấp nhất) / 2. BUY cộng giá × số lượng từ 95% giá giữa đến bid cao nhất. SELL cộng từ ask thấp nhất đến 105% giá giữa.
- BUY % = BUY / (BUY + SELL) × 100. Imbalance = (BUY − SELL) / min(BUY, SELL) × 100. Dùng toàn bộ mức quan sát được trong vùng để tính tổng. Danh sách Top 5 hoặc Top 10 chỉ dành cho tab tường.
- **Live** dùng WebSocket @depth@100ms kết hợp ảnh chụp REST 1.000 mức mỗi bên. Dữ liệu được gom theo nhịp 100 ms khi có thay đổi. Độ trễ phụ thuộc Binance và mạng. Khi mất chuỗi cập nhật, server kết nối lại và đồng bộ từ đầu.
- **REST** màu vàng kèm giờ lấy dữ liệu là chế độ dự phòng khi WebSocket lỗi. Tần suất chậm hơn, thời gian thử lại tăng dần tới khoảng một phút cộng thời gian chờ mạng. Nếu không có dữ liệu, kiểm tra mạng, DNS và quyền truy cập Binance Futures ở nơi chạy server. Máy chủ phải kết nối được fapi.binance.com và fstream.binance.com qua cổng 443.
- **Thiếu độ sâu** hiển thị riêng độ phủ từng bên. Tổng và Top 5 chỉ dựa trên phần thu thập được. Có thể lệch khi hai bên có độ phủ khác nhau. Nếu Binance trả HTTP 429 hoặc 418, chờ hết giới hạn trước khi thử lại.
- Nếu trang không mở, xem log trong cửa sổ lệnh. Nếu thiếu node:sqlite, kiểm tra lại node -v và cài Node 24. Nếu npm ci lỗi, kiểm tra mạng và đảm bảo có package-lock.json. Nếu dữ liệu biến mất sau khi deploy, kiểm tra hạn coin và Volume.
- Windows lưu SQLite trong data/depth.sqlite. Muốn sao lưu, dừng server rồi sao chép cả thư mục data. Không xóa thư mục này khi cập nhật code.

## 5. Tìm và sửa mã nguồn

| Đường dẫn | Chức năng |
| --- | --- |
| `server.js`, `src/server/start.js` | Khởi động máy chủ và lên lịch quét |
| `src/server/http.js`, `runtime.js` | Tuyến HTTP, kiểm tra phiên, SSE và các dịch vụ chạy nền |
| `src/server/market-pool.js` | Chia sẻ kết nối dữ liệu công khai |
| `src/client/` | Điểm vào React, App, sidebar, sự kiện thị trường, tùy chọn trình duyệt |
| `src/client/components/` | Box có thể kéo chỉnh chiều rộng và nút sao chép |
| `src/database/` | Mở kho dữ liệu theo chủ sở hữu, lưu trạng thái và lịch sử SQLite |
| `src/modules/orderbook/` | Thẻ coin, tường lệnh, lịch sử, gia hạn và xóa |
| `src/modules/basis/` | Điều kiện Basis, Chart, dữ liệu nến, Data và chi tiết tín hiệu |
| `src/modules/volume/` | Lấy dữ liệu đa sàn, tính tổng theo kỳ, Treemap và bảng Markets |
| `src/modules/analytics/`, `src/modules/search/` | Long/Short, bộ lọc và kết quả tìm kiếm |
| `src/modules/alerts/`, `src/modules/notifications/` | Cảnh báo, thông báo web và Telegram |
| `src/modules/account/` | Đăng nhập, phiên và đổi mật khẩu |
| `src/exchanges/` | Xử lý HTTP và chuyển đổi dữ liệu riêng cho 7 sàn |
| `src/shared/` | Hàm dùng chung cho định dạng, mã coin, khung thời gian và thông báo lỗi |
| `src/styles/index.css` | Thứ tự nạp CSS dùng chung và CSS theo chức năng |
| `scripts/`, `tests/` | Lệnh đặt lại mật khẩu và các bài kiểm thử |

- Sửa JSX hoặc CSS trong `src`, chạy `npm run build` rồi tải lại trang. Không sửa trực tiếp `public/ui.js` và `public/ui.css` vì lần build kế tiếp sẽ ghi đè.
- Với lỗi riêng một sàn, kiểm tra `src/exchanges/<tên-sàn>/volume.js`. Mỗi sàn định nghĩa mã hợp đồng, URL và hàm đọc dữ liệu. `src/exchanges/request.js` phân loại lỗi HTTP và mã lỗi trong JSON. `src/modules/volume/volume.js` ghép kết quả, lưu cache 25 giây và giữ các phần thành công.
- Sau khi sửa, chạy `npm test`. Các bài trong `tests/exchanges.test.js` sử dụng phản hồi mô phỏng để kết quả không phụ thuộc mạng. Khi kiểm tra kết nối thực, mở Volume cho BTC và bấm vào trạng thái bên dưới tên sàn để xem chi tiết.

## 6. Long/Short

Bấm một coin, chọn **Long/Short**, sau đó chọn 5m, 15m, 30m, 1H hoặc 4H. Mặc định là 15m. Trình duyệt ghi nhớ khung đã chọn. Trên màn hình hẹp, vuốt ngang bảng để xem thêm cột. Mỗi trang gồm tối đa 10 dòng.

- Taker Buy là giá trị mua chủ động bằng USDT (trường 10 của mảng nến, đếm từ 0). Taker Sell bằng tổng giá trị giao dịch (trường 7) trừ Taker Buy. Delta bằng Taker Buy trừ Taker Sell. Delta/Vol là Delta chia tổng giá trị giao dịch rồi nhân 100%. Khi không có giao dịch, tỷ lệ hiển thị dấu gạch ngang.
- **Long/Short** kiểm tra dữ liệu khoảng 30 giây một lần trong khi mở tab. Binance công bố số liệu theo khung đã chọn. Bảng ghép tối đa 30 mốc gần nhất từ globalLongShortAccountRatio, topLongShortAccountRatio và topLongShortPositionRatio. Mỗi ô hiển thị Long màu xanh, Short màu đỏ. Dấu gạch ngang chỉ dữ liệu thiếu. Hai nhóm tài khoản tính theo số tài khoản, nhóm vị thế tính theo quy mô vị thế.
- Khi cập nhật từ bản cũ, dừng server, chép đè các tệp dự án gồm thư mục public, giữ thư mục data và chạy lại. Trên Railway giữ nguyên Volume /data. Tải lại trình duyệt bằng Ctrl+F5 nếu giao diện còn bản cũ.

## 7. Average 15 phút trong tab Lịch sử (v1.3.0)

- Bản ghi 19:30 so sánh ảnh chụp sổ lệnh ±5% tại thời điểm lưu với thanh khoản trung bình từ 19:15:00 đến trước 19:30:00. Mẫu lúc 19:30:00 thuộc kỳ tiếp theo. Tất cả mốc giờ hiển thị theo giờ Việt Nam.
- Mỗi giây server lấy tối đa một mẫu hợp lệ cho mỗi coin. Average BUY và SELL là trung bình cộng của giá trị lệnh chờ theo từng giây. Average Imbalance = 100 × (BUY Avg − SELL Avg) / min(BUY Avg, SELL Avg). Áp dụng cả khi đọc bản ghi cũ có đủ hai giá trị trung bình.
- 900/900 là đủ mẫu. Nếu thêm coin giữa kỳ hoặc mất mạng, server chia cho số mẫu thực nhận, bỏ qua giây bị thiếu. Dữ liệu Live từ 5 giây trước trở lên bị bỏ qua. REST dự phòng chỉ được tính lúc nhận phản hồi mới. Nếu một số mẫu không bao phủ hết ±5%, chúng vẫn được tính và bảng ghi rõ số mẫu thiếu độ sâu.
- Khi mất mạng tại ranh giới 15 phút, chương trình lưu Average nếu có mẫu và hiển thị dấu gạch ngang tại cột ảnh chụp. Nếu dữ liệu trở lại trong kỳ kế tiếp, cột ảnh chụp được bổ sung kèm giờ thực tế.
- Các tổng đang cộng dồn nằm trong RAM. Khởi động lại server giữa kỳ sẽ mất các mẫu của kỳ đang chạy trước khi khởi động lại. Kết quả đã lưu nằm trong SQLite cùng lịch sử. Bản ghi cũ và ảnh chụp lúc mới thêm coin chưa có Average nên hiển thị dấu gạch ngang.
- Cập nhật bằng cách dừng chương trình, giải nén đè lên thư mục dự án, giữ nguyên data và chạy START-WINDOWS.bat. Trên Railway giữ cùng Volume /data. Không cần cấu hình thêm hay cài thư viện mới từ v1.2.0.

## 8. Sidebar và Tìm kiếm Long/Short (v1.5.0)

**Cập nhật từ bản 1.3.0**. Dừng server, sao lưu thư mục data rồi giải nén đè toàn bộ mã nguồn, kể cả public. Không xóa data. Chạy START-WINDOWS.bat hoặc npm start với Node.js 24 và tải lại trang bằng Ctrl+F5. Nếu cài mới, dùng npm ci trước npm start. Trên Railway, giữ Volume /data và một replica. Không cần API Key hoặc biến môi trường mới.

- **Order Book** giữ giao diện kéo thả và năm tab khi mở coin gồm Lịch sử, Long/Short, Tường ±5%, Tường ±10% và Volume. Sidebar có thể thu gọn bằng nút cạnh Futures. Trên điện thoại, đóng bảng chi tiết rồi bấm ☰ để chọn trang.
- **Tìm kiếm** là bộ lọc thủ công trên danh sách hợp đồng USDT vĩnh cửu đang giao dịch trên Binance Futures ở thời điểm bấm tìm. Khi tìm quá khứ, mã đã hủy niêm yết không xuất hiện. Mã chưa niêm yết ở mốc đó có thể thiếu dữ liệu.
- **Cảnh báo** gồm ba tab Biến động giá, Order Book Basis và Order Book, chạy độc lập trên máy chủ và lưu kết quả 7 ngày.

### Cách lọc

1. Vào Tìm kiếm, chọn 5m, 15m, 30m, 1H hoặc 4H. Mặc định 15m. Giữ Kỳ đã đóng gần nhất hoặc bỏ tích để nhập giờ Việt Nam trong 30 ngày gần đây. Ví dụ chọn 15m lúc 11:38 thì quét kỳ kết thúc 11:30. Mốc 4H theo giờ Việt Nam là 03:00, 07:00, 11:00, 15:00, 19:00, 23:00.
2. Chọn các dòng cần lọc. Mặc định cả ba dòng LONG > 55% và AND. Đổi từng dòng thành LONG hoặc SHORT với >, ≥, < hoặc ≤ và nhập từ 0 đến 100. Giá trị đúng 55% không qua điều kiện > 55%. AND yêu cầu đủ các điều kiện đã bật. OR yêu cầu ít nhất một điều kiện đúng. Đặt lại chỉ đặt lại bộ lọc.
3. Bấm Tìm kiếm. Server cố định mốc đã chọn cho toàn bộ lượt quét. Có thể chuyển trang hoặc đóng trình duyệt. Giữ server chạy. Một server chỉ chạy một lượt tại một thời điểm. Nút Dừng quét giữ nguyên kết quả trước. Nếu server khởi động lại khi đang quét, cần bấm tìm lại.
4. Bấm tên cột để sắp xếp theo tỷ lệ của hướng đã chọn ở lần quét đó. Xanh là Long, đỏ là Short. Số in đậm và gạch chân đạt điều kiện. Bấm mã để mở tối đa 30 mốc lịch sử Long/Short tới kỳ đã chọn. Bấm ＋ để theo dõi 12 giờ trong Order Book. Dấu ✓ cho biết mã đã có. Trên điện thoại, cuộn ngang bảng để xem hết các cột.
5. Tài khoản giữ bộ lọc. Database lưu kết quả hoàn tất gần nhất ở bảng last_search, độc lập với thời hạn 12 giờ của coin. Khi có kết quả mới, bảng này được thay thế, kể cả khi quét thành công nhưng không có mã đạt. Nếu tất cả mã thiếu dữ liệu, server giữ kết quả trước. Kết quả đã lưu luôn có mốc và điều kiện riêng.

### Tốc độ và dữ liệu thiếu

Ứng dụng giới hạn tổng tốc độ gọi 3 API tỷ lệ ở khoảng 3 yêu cầu/giây cho một tiến trình, dùng chung với tab Long/Short. Ví dụ 500 mã cần đủ 1.500 yêu cầu thì riêng thời gian xếp lượt khoảng 8 phút 23 giây. Với AND, chương trình loại sớm mã đã trượt để giảm số lần gọi. Kết quả từng API đúng mốc được lưu tạm trong RAM để lọc lại nhanh hơn. Không dùng số liệu của mốc gần nhất thay cho mốc yêu cầu.

Nếu Binance chưa công bố kịp hoặc lỗi kết nối, ứng dụng thử lại một lần khi phù hợp, tạm chờ khi có HTTP 429/418. Cột thiếu hiển thị —. Mã không thể kết luận được ghi vào danh sách thiếu. Mã đã đủ thông tin để kết luận vẫn được tính, ví dụ OR có một điều kiện đúng. Lỗi API có thể trùng các nhóm thống kê. Có thể bấm tìm lại cùng mốc để bổ sung. Nguồn dữ liệu tại https://developers.binance.com/en/docs/catalog/core-trading-derivatives-trading-usd-s-m-futures/api/rest-api/market-data

## Cảnh báo trong phiên bản 1.10.2

Giữ thư mục data khi nâng cấp. Dừng phiên bản cũ bằng Ctrl+C, cập nhật mã, chạy npm install và npm start. Mở Cảnh báo để tùy chỉnh ngưỡng và bấm Lưu cài đặt. Có thể đóng trình duyệt khi Node.js vẫn chạy và máy có mạng.

- Mặc định bật, quét USDT Perpetual khung 1H. Chọn 5m, 15m, 30m, 1H, 2H, 4H, 6H, 12H hoặc 1D, chọn hướng và nhập ngưỡng, bấm Lưu cài đặt. Điều kiện mặc định là (đóng − mở) / mở × 100 > 10. Đúng 10% sẽ bỏ qua. Nến theo UTC, giờ hiển thị ở Việt Nam. Nến ngày đóng lúc 07:00 VN.
- Khi khởi động và cảnh báo đang bật, máy chủ chỉ kiểm tra nến vừa đóng gần nhất. Khi đổi điều kiện, đổi khung hoặc bật lại, bắt đầu từ lần đóng nến kế tiếp. Đồng bộ giờ Windows tự động để thời điểm quét chính xác.
- WebSocket nhận nến đóng và cập nhật bảng ngay khi phát hiện. Số đăng ký tính theo nhóm kết nối đã nhận dữ liệu. REST kiểm tra các mã thiếu sau khoảng 1,5 giây, kể cả khi WebSocket đang kết nối lại. Kiểm tra toàn bộ thị trường khi khởi động có thể mất lâu hơn. Bộ quét tự thử lại khi lỗi mạng. Chỉ kiểm tra nến gần nhất khi mạng phục hồi.
- Mỗi coin có tối đa một dòng cho mỗi khung và thời điểm đóng. Lịch sử giữ 7 ngày, mỗi trang tối đa 5 nhóm. Dữ liệu cảnh báo cũ tự chuyển sang nhãn 1H. Sao lưu data trước khi nâng cấp vì bảng SQLite đổi cấu trúc.
- Taker Buy bằng khối lượng mua chủ động tính theo USDT chia tổng khối lượng USDT của nến. Sell là phần còn lại. Bên vượt 52% được in đậm.
- Delta / Volume bằng (mua − bán) chia tổng khối lượng, biểu diễn theo %. Buy / Sell và Delta/Vol hiển thị một chữ số thập phân. Tính trước khi làm tròn. Các tỷ lệ chỉ để tham khảo, không lọc bỏ cảnh báo.

- Mỗi coin nằm trên một hàng. Trên màn hình nhỏ, vuốt ngang để xem các cột còn lại. Bấm ＋ Add để theo dõi coin trong Order Book.

### Tự theo dõi và gia hạn

- Mỗi cảnh báo giá mới ở bất kỳ khung đã chọn nào sẽ thêm coin hoặc đặt lại hạn theo dõi thành 12 giờ từ lúc phát hiện. Vị trí và lịch sử của coin đang theo dõi được giữ nguyên. Nếu đã đủ 50 coin, cảnh báo vẫn được lưu và có thể thêm bằng tay sau khi có chỗ trống.
- Nút thùng rác xóa coin và lịch sử theo dõi Order Book của coin đó sau khi xác nhận. Các lịch sử cảnh báo vẫn giữ 7 ngày. Nút dấu cộng cho phép thêm lại. Hai nút đồng bộ theo danh sách coin ở các tab. Khởi động lại không xử lý lại cảnh báo đã lưu.

### Cảnh báo → Order Book Basis

- Chỉ kiểm tra coin đang có tag BASIS, kể cả khi có thêm PUMP. Mỗi mốc 15 phút đạt điều kiện vẫn được ghi trong lịch sử 7 ngày. Lần đầu đủ điều kiện sẽ tạo thông báo theo cấu hình, gắn ORDERBOOK và tự tạm dừng riêng coin đó. Không gia hạn coin.
- Mặc định bật, chọn **Snapshot + Average**, BUY & SELL, ±5% và **Đảo chiều**. So sánh hai kỳ liên tiếp cùng nguồn. Imbalance phải đổi từ âm sang dương hoặc ngược lại. Chế độ **%** còn yêu cầu trị tuyệt đối của kỳ mới vượt mức nhập, ban đầu là 50%.
- Snapshot lấy trong 5 giây đầu mốc. Average cần đủ 900 mẫu mỗi kỳ. Chỉ cần một nguồn đạt. Khi cả hai đạt, chỉ dùng Average. Độ sâu ±10% cần dữ liệu tích lũy từ bản này. Cột lịch sử đánh dấu khi sổ lệnh thiếu phạm vi.
- Trong Thao tác, bấm **⏸** dừng thông báo Web và Telegram riêng cho mã đó. Lịch sử vẫn cập nhật. Bấm **▶** ở hàng bất kỳ của mã hoặc danh sách tạm dừng để bật lại từ kỳ tới. Nhấp phải vào box → Xóa tag ORDERBOOK cũng bật lại. Trạng thái được giữ qua khởi động lại và được xóa khi coin hết hạn hoặc bị xóa. Không gửi bù.
- Trong Cài đặt → Thông báo, mỗi kênh có một lựa chọn **Order Book Basis** chung cho hai hướng. Khi nâng cấp, kênh đã chọn tất cả sẽ có thêm loại mới. Nếu trước đó chỉ chọn một số loại, hãy tích thêm loại mới trên kênh muốn nhận.

### Cảnh báo → Order Book

- Chỉ kiểm tra coin trong Order Book. Không thêm hay gia hạn khi báo đảo chiều. Bản mới cài dùng 50%, nâng cấp giữ ngưỡng đã lưu.
- Hai mốc cách nhau đúng 15 phút. Snapshot dùng dữ liệu trong 5 giây đầu mỗi mốc. Average yêu cầu cả hai kỳ đủ 900/900 mẫu. Nếu thiếu độ sâu ±5%, dùng mức đã nhận và ghi chú. Nếu có một bên bằng 0 thì bỏ qua.
- BUY nếu trước âm và hiện tại lớn hơn ngưỡng dương. SELL nếu trước dương và hiện tại thấp hơn ngưỡng âm. Đúng ngưỡng hoặc cùng dấu đều bỏ qua. Ví dụ −10% → +51% báo BUY khi đặt 50%. Với BUY 300K và SELL 100K, Imbalance là +200%.
- Cảnh báo cũ vẫn lưu đến khi hết hạn. Bảng tính lại Imbalance từ BUY và SELL, giữ nhãn cảnh báo cũ cho các bản ghi chưa lưu mốc trước.

### Sao chép mã coin

Bấm biểu tượng hai ô chồng nhau cạnh mã trong Order Book, Cảnh báo hoặc Tìm kiếm. Ví dụ KOMAUSDT được sao chép nguyên mã, không kèm .P hay khung nến. Dấu ✓ xanh xác nhận thành công trong 1,5 giây. Nếu trình duyệt chặn clipboard, sao chép thủ công trong hộp thoại.

## Volume đa sàn

Giữ thư mục data hiện có, dùng Node.js 24 và chạy npm ci rồi npm start. Giao diện đã build sẵn. Khi sửa JSX hoặc CSS, chạy npm run build trước khi khởi động lại.

Mở chi tiết tín hiệu Basis và chọn Volume cạnh Chart, Data hoặc mở chi tiết coin trong Order Book và chọn Volume sau Lịch sử. Tab dùng mã đang xem và dữ liệu hiện tại, kể cả khi xem tín hiệu cũ. Hai khung dùng chung thời gian đã chọn. Trên màn hình nhỏ, bảng nằm dưới biểu đồ. Kéo ngang bảng để xem thêm cột hoặc chọn Cột hiển thị. Tìm sàn chỉ lọc bảng. Dữ liệu cập nhật mỗi 30 giây khi tab đang mở.

Chỉ so sánh hợp đồng vĩnh cửu USDT theo mã trên Binance, Bybit, KuCoin, Gate, Bitget, MEXC và OKX. Giá trị hiển thị theo quy ước 1 USDT ≈ 1 USD. Tỷ trọng tính trong các sàn trả về Volume hợp lệ. Mã khác quy cách như 1000TOKEN và TOKEN không tự gộp. Dấu — có thể do thiếu hợp đồng, thiếu nến, lỗi kết nối hoặc giới hạn API.

Volume 24h ưu tiên ticker, dự phòng bằng 96 nến 15m đã đóng (OKX dùng cách này). Các khung khác dùng nến 15m đã đóng. Màu tính theo tổng nến đóng so với khoảng liền trước cùng độ dài, có thể lệch mốc ticker dưới 15 phút. Không đủ nến hoặc kỳ trước bằng 0 thì không tính phần trăm. Biến động giá luôn là 24h. Funding hiển thị kỳ khi sàn cung cấp.

### Đọc trạng thái từng sàn

Khi có cảnh báo, bấm vào dòng chữ dưới tên sàn để xem phần bị lỗi cùng mã HTTP hoặc mã API nếu có. Bấm lần nữa để thu gọn. Nếu chỉ một nguồn bị lỗi, giá trị hợp lệ từ các nguồn khác vẫn hiển thị.

| Trạng thái | Ý nghĩa |
| --- | --- |
| Chưa niêm yết | Sàn báo không tìm thấy mã hợp đồng đã gửi. Mã có thể khác cách đặt tên trên sàn này. |
| Truy cập bị từ chối | Yêu cầu bị chặn, ví dụ HTTP 403. Chưa thể kết luận về việc niêm yết. |
| Giới hạn API | Sàn đang hạn chế truy vấn, ví dụ HTTP 429. |
| Mất kết nối / Quá thời gian phản hồi | Lỗi mạng hoặc yêu cầu hết thời gian chờ. |
| Không đủ dữ liệu | Thiếu thông tin giá, Funding, nến kỳ hiện tại hoặc kỳ so sánh. |
| Sai định dạng dữ liệu / Lỗi API | Phản hồi không đọc được hoặc sàn báo lỗi khác. |
| Sàn tạm thời không phản hồi | Lỗi máy chủ từ nguồn dữ liệu. |

Khi kỳ trước có Volume bằng 0, phần trăm thay đổi không xác định. Bảng không tự thay giá trị thiếu bằng 0. Mã lỗi lạ được giữ dưới dạng lỗi chung thay vì tự kết luận coin chưa niêm yết.
