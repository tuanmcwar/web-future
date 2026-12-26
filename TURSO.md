# Future 3.5.0 trên Railway với Turso

## Nâng cấp từ Turso 3.2.0 hoặc 3.3.0

Bản 3.4.0 tự bổ sung bảng coin_tags. Dữ liệu cũ chưa có thông tin nguồn sẽ không bị gán nhãn tùy ý.

Giữ nguyên database, token và PUBLIC_ORIGIN. Bảng user_preferences được bổ sung tự động để lưu Top 5/10, khung Long/Short và bộ lọc Tìm kiếm. Không nhập lại SQLite. Đổi mật khẩu admin mặc định trước khi mở quyền cấu hình Telegram và Web từ xa.

## Trước khi deploy

Nếu cần giữ dữ liệu hiện tại, hãy sao lưu và hoàn thành phần chuyển dữ liệu bên dưới **trước khi push lên nhánh tự deploy**. Nếu dữ liệu đang ở ổ tạm của Railway, thay phiên bản đang chạy có thể làm mất bản duy nhất. Hãy giữ Volume cũ đến khi đã đối chiếu tài khoản và lịch sử.

## Chạy với Turso trống hoặc đã nhập xong

1. Dùng một database Turso Cloud libSQL riêng cho Future. Tạo token đọc và ghi cho database này. Không đưa token vào Git, ảnh chụp hoặc mã giao diện.
2. Trong Railway, mở service Future → Variables. Đặt từng biến bên dưới. Dùng tên miền HTTPS thực của web cho PUBLIC_ORIGIN, bỏ dấu / cuối. Không dùng URL Turso làm địa chỉ web.

| Biến | Giá trị |
|---|---|
| DATABASE_TYPE | turso |
| TURSO_DATABASE_URL | URL libsql:// lấy từ Connect |
| TURSO_AUTH_TOKEN | Token vừa tạo, không có dấu nháy |
| PUBLIC_ORIGIN | https://ten-web.up.railway.app |
| INITIAL_ADMIN_PASSWORD | Nên đặt mật khẩu riêng 12–128 ký tự trước khi khởi tạo tài khoản trên web công khai |

3. Nếu bỏ INITIAL_ADMIN_PASSWORD, tài khoản mới mặc định là admin với mật khẩu admin, kể cả trên HTTPS. Bất kỳ ai biết địa chỉ đều có thể thử thông tin này. Đặt mật khẩu riêng trước khi công khai. Biến chỉ áp dụng lúc tạo tài khoản. Đổi mật khẩu tài khoản đã có trong Cài đặt → Bảo mật.
4. Đẩy nội dung thư mục chứa Dockerfile lên GitHub. Giữ một replica, tắt chế độ ngủ nếu cần quét cả ngày. Chạy bằng Dockerfile đi kèm. Không cần tạo Railway Volume. Nếu chỉ có URL hoặc token, Future sẽ dừng khi cấu hình thiếu. Khi không có cả ba biến database, chương trình dùng SQLite tại DATA_DIR như bản cũ.
5. Kiểm tra log có “Turso đã kết nối”. Mở /health trên tên miền web. Đăng nhập và kiểm tra danh sách coin. Để xác nhận lưu lâu dài, thay đổi tên hiển thị, đợi thông báo lưu thành công rồi kiểm tra lại sau một lần redeploy. Trong Turso → Edit Data có thể xem bảng coins, history và users. Không chia sẻ ảnh các bảng chứa dữ liệu riêng.

## Chuyển dữ liệu từ SQLite 3.1.0

Chỉ dùng nếu muốn giữ dữ liệu cũ. Nếu khởi động app với Turso trống trước, Future sẽ tạo tài khoản mới. Công cụ nhập sẽ từ chối ghi đè.

1. Tạo bản sao SQLite nhất quán của depth.sqlite. Nếu chạy trên Windows, dừng ứng dụng trước, sao chép cả thư mục data gồm cả các tệp -wal và -shm nếu có. Nếu chỉ có bản đang chạy trên Railway, hãy lấy bản sao lưu SQLite ra ngoài trước khi triển khai mới. Không đưa thư mục data lên Git.
2. Trên máy có bản sao, giải nén Future 3.5.0, cài Node.js 24 và chạy npm ci trong thư mục có package.json.
3. Tạo tệp .env.turso ở đó, mỗi dòng là một biến. Thay cả hai giá trị mẫu. Tệp này chỉ dùng cho lệnh nhập dưới đây.

```dotenv
TURSO_DATABASE_URL=libsql://ten-database.turso.io
TURSO_AUTH_TOKEN=thay_bang_token_cua_ban
```

4. Chạy trong PowerShell với đường dẫn thực tế của bản sao.

```powershell
node --env-file=.env.turso scripts/migrate-turso.js "C:\backup\data\depth.sqlite"
```

Nếu đã khai báo hai biến trong terminal, có thể dùng `npm run migrate:turso -- "C:\backup\data\depth.sqlite"`. Không truyền đường dẫn sẽ đọc depth.sqlite trong DATA_DIR hoặc ./data.

5. Chờ thông báo số dòng đã chuyển và đối chiếu. Công cụ đọc nguồn ở chế độ chỉ đọc. Nếu nhập bị gián đoạn, Future từ chối mở dữ liệu chưa hoàn chỉnh. Giữ bản gốc và nhập lại vào một Turso trống khác. Xóa tệp .env.turso khỏi máy khi không cần. Khi nhập thành công, cấu hình Railway như trên và kiểm tra dữ liệu trước khi bỏ Volume.

## Vận hành

- Turso giữ các bảng chính của Admin ID 1. Gồm tài khoản, phiên, coin, lịch sử, cảnh báo, hàng đợi thông báo, cấu hình và kết quả tìm kiếm gần nhất. Chiều rộng bảng, trạng thái sidebar và khung nhìn vẫn nằm trên từng thiết bị. Quy tắc hết hạn coin và lịch sử giữ nguyên. Token Telegram trong cấu hình là dữ liệu nhạy cảm.
- Future tải dữ liệu vào SQLite trong RAM khi khởi động. Bảng càng lớn thì khởi động càng lâu và dùng RAM càng nhiều. Không sửa trực tiếp bảng hoặc chạy thêm một máy chủ dùng chung database. Khi phát hiện tiến trình khác đã ghi, bản cũ dừng để tránh ghi đè.
- Thao tác POST thành công chờ ghi xong. Dữ liệu quét nền được gom khoảng 2 giây một lần. Nếu kết nối lỗi, máy chủ thử lại và trả 503 khi đã phát hiện lỗi ghi. Thay đổi chưa đồng bộ có thể mất nếu tiến trình bị dừng đột ngột. /health phản ánh tình trạng lỗi ghi đã phát hiện, không tự truy vấn Turso mỗi lần.
- Để đặt lại mật khẩu khi quên, dừng máy chủ đang ghi, chạy npm run reset-password ở terminal tương tác với cùng biến Turso rồi khởi động lại. Nếu dùng tệp biến trên máy cá nhân, chạy `node --env-file=.env.turso scripts/reset-password.js`. Thao tác này thu hồi mọi phiên.
- Gia hạn hoặc thay token trước khi hết hạn. Giữ kín URL cấu hình và token. Chi phí tài nguyên chạy web trên Railway và hạn mức sử dụng Turso vẫn áp dụng.
