# Nhật ký thay đổi

Mọi thay đổi đáng kể của mod Trainer. Tạo tự động bởi `tools/changelog.mjs` mỗi lần phát hành.
[English](CHANGELOG.md)

## 1.2.0 — 2026-12-13

### Tính năng mới

- Thêm Cửa sổ riêng: mở mọi bảng Trainer trong một cửa sổ trình duyệt riêng, kê cạnh game. (26cda8d)
- Open the trainer panels in a separate window (#26) (235ce4f)
- Thêm bảng Chỉnh NPC: đổi cảnh giới, tư chất, linh căn, thể chất của từng NPC. (265d45f)
- Ngự linh: chỉnh cảnh giới, tư chất, hệ, thiên phú, chiêu và gắn bó của từng con. (e8f45eb)
- NPC editor panel (realm, talent, spirit root, constitution) (#28) (4d34b0b)
- Edit a familiar's stats in the Ngự linh panel (#29) (0ea4782)

### Sửa lỗi

- Chỉnh NPC chỉ áp dụng cho gia đình, đạo lữ và bằng hữu. (7dc25ee)
- Chỉnh NPC: báo rõ khi không đổi được; bỏ qua người không có linh căn. (c89b370)
- Ngự linh: không đoán bậc thiên phú khi không đọc được từ game. (2b428bd)
- Không còn chữ "null" thừa trong phần chỉnh chỉ số ngự linh với linh thú không phải thú cưng. (fadd7e8)
- Đổi cảnh giới ngự linh thì danh sách tiểu cảnh giới cập nhật theo tên của cảnh giới đó. (6956502)
- "Ngang chủ" luôn đưa ngự linh lên đúng cảnh giới chủ; giới hạn cảnh giới lấy từ bảng cảnh giới chung. (afa79f2)

## 1.1.0 — 2026-12-12

### Tính năng mới

- Thêm bảng Cờ vây: gợi ý nước đi ngay trên bàn, hoặc để Trainer tự đánh hộ cho thắng / cho thua. (9febc29)
- Go (cờ vây) helper — hints, play to win, play to lose (#12) (9652559)
- Bảng Cờ vây thành bảng Trò chơi nhỏ, thêm Ô ăn quan: gợi ý ô nên rải, hoặc tự chơi hộ cho thắng / cho thua. (9186375)
- Trò chơi nhỏ thêm Giải trận và Phá cơ quan: hiện đáp án ngay trên bàn hoặc để Trainer tự giải. (4e34e1b)
- Trợ giúp trò chơi nhỏ: Câu cá tự câu, Việc vặt làm hộ, Đám trẻ (trốn tìm, bắn bi, ô ăn quan, đá cầu, thả diều) gợi ý / chơi thắng / nhường. (1c94791)
- Bảng Dị hỏa: nhập thân bất kỳ ngọn lửa nào (không phải đánh hỏa linh), lên bậc tối đa, nâng phẩm, dung hợp hệ thứ hai, xóa hỏa độc. (e1821b6)
- Bảng Ý cảnh: đặt bậc từng đạo ý, chọn ý chính, thông thần, chọn / đổi nhánh ý cảnh. (214473a)
- Linh bổ thêm Pháp Hải Kinh (+200% pháp lực) và Binh Hồn Quyết (+30% uy chiêu vũ khí: kiếm, đao, trọng binh, ám khí). (51a71f1)
- Bảng Ngự linh: thu nhận ngự linh mọi loại với tư chất cao nhất, làm hoàn mỹ, chữa lành tất cả, nới rộng ngự linh đại. (ca389c2)
- Thêm bảng Ảnh chụp nhân vật: lưu mốc, xuất/nhập JSON nhân vật và nạp lại. (86fe18b)
- Trợ giúp Truy tung (lộ dấu / tự truy), Tiềm hành (chỉ cách / tự lẻn), Điều tra (lộ hung thủ / tự phá án), Tranh đoạt (gợi ý / tự tranh). (db04cfd)
- Sòng bạc (mặc định tắt): gợi ý cách thắng ván tới, hoặc thắng hộ 1/3/5/10 ván ở bàn đang ngồi. (e3384a0)
- Mini-game helper framework, add Ô ăn quan (#14) (792e396)
- Mini-games — solve formation and mechanism puzzles (#15) (c2418c1)
- Mini-game helpers for fishing, chores and kids' games (#16) (6b31cb4)
- Mini-game helpers for tracking, stealth, inquiry and race (#17) (fbb789e)
- Opt-in casino helper (hints, win for you) (#18) (0e8accf)
- Dị hỏa panel (strange fire) (#19) (a56f878)
- Ý cảnh panel (intent) (#20) (3a7fd4f)
- Linh bổ for pháp lực and weapon power (#21) (fc1d99a)
- Ngự linh panel (familiars) (#22) (fde5bcb)
- Character snapshot panel (save points, JSON export/import) (#24) (690981d)

### Sửa lỗi

- Dị hỏa: bỏ hệ thứ hai thì bậc lửa không vượt trần mới. (974be3f)
- Ý cảnh: đổi nhánh bị từ chối thì giữ nguyên nhánh cũ. (c038190)
- Ngự linh: nhãn hoàn mỹ xét cả tiểu cảnh giới; từ chối mẫu không hợp lệ. (90ffe7a)
- Ảnh chụp không ghi kiếp nào cũng phải tích "Cho nạp từ kiếp khác". (5990b23)
- Câu cá: phân biệt đúng "hết cá" và "yêu ngư cắn câu". (7dd0510)
- Tiềm hành không làm treo trò chơi; tự lẻn / tự tranh chỉ đi đường thắng. (347370d)
- Sửa lỗi kiểm tra sau khi gộp beta (bỏ bảng Cờ vây cũ, sửa mục lục wiki). (e4baae1)

### Thay đổi khác

- Thêm `npm run dev` để cài bản đang sửa vào game đang mở và tự tải lại khi lưu. (d2d12f8)
- Npm run dev hot-reloads the mod into a running game (#23) (9474a9d)

## 1.0.3 — 2026-12-12

### Sửa lỗi

- Bỏ giới hạn số lượng; số lớn được viết gọn để không tràn khung (a4bf056)
- Bảng mod không còn nhảy ô nhập số trên màn hình nhỏ; nút đều hàng, nhập được 1.000.000 (40732a3)
- Keep cultivation numbers below the safe ceiling (a59fb42)
- Sửa số lỗi brings the cultivation multiplier back to its own cap (e385bc3)
- Cap amounts at 1 triệu tỷ to leave the game headroom; read "0,500" as a decimal (dbfa97f)
- Free amounts, steady panel layout; add the wiki (#9) (89833ff)

### Thay đổi khác

- Thêm wiki: hướng dẫn cài đặt, cách dùng từng bảng kèm ảnh, cập nhật và hỏi đáp (def739b)
- Describe free amounts and short numbers; new panel screenshots (46bcce1)
- CLAUDE.md states the 1e15 cap (af4e647)

## 1.0.2 — 2026-12-12

### Tính năng mới

- Mod tự kiểm và cập nhật bản mới ngay trong game, có nút quay về bản trước (4303d7c)

## 1.0.1 — 2026-12-12

### Sửa lỗi

- Hỗ trợ game v0.3.3; báo khi chỉ nạp được một phần vật phẩm (thường do đang cài bản mod cũ) (116874c)

### Thay đổi khác

- Nhánh beta nhận mọi PR, main chỉ nhận bản phát hành; phát hành qua PR tự động; thêm Claude Code trên GitHub Actions (3aadf87)
- Approve the checks of the bot's release PRs (ab89a81)
- Drop the real-game validator job and the weekly run (3f275aa)

## 1.0.0 — 2026-12-12

### Tính năng mới

- **release:** Tự động tăng phiên bản và tạo nhật ký thay đổi song ngữ (Việt / Anh), đăng GitHub Release kèm tệp zip (52df638)

### Thay đổi khác

- Bản đầu tiên của mod Trainer cho Vạn Kiếp Tu Tiên: mod nhiều tệp trên API mod v1 và bộ giao diện của game, mỗi tính năng một bảng (tài nguyên, chỉ số, tu luyện, khởi đầu kiếp, linh căn, căn cốt, kinh mạch, vật phẩm, túi đồ, thần khí, linh bổ, pháp bảo Thủy/Băng, NPC) (062384d)
- Thêm CI: kiểm tra cú pháp và vật phẩm, thử nghiệm giả lập, chạy bộ kiểm tra thật của game (bd1f349)
- CI: nâng các action lên v7 (Node 20 đã ngừng hỗ trợ) (9b3720b)
- Công cụ game: chờ Chrome không giao diện tới 40 giây, báo lỗi rõ nếu không khởi động được (f01811c)
- README tiếng Việt và tiếng Anh, cảm ơn tác giả game và dẫn tới wiki của game (da6c336)
- **release:** Chỉ bản phát hành có phiên bản cao nhất được đánh dấu Latest (3de2193)

