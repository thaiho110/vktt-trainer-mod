# Trainer — mod cho Vạn Kiếp Tu Tiên

**Tiếng Việt** · [English](README.en.md)

Trainer (mã mod `tien_trainer`) là bộ công cụ chỉnh sửa cho game **Vạn Kiếp Tu Tiên**, viết trên API mod v1
và bộ giao diện (ui.kit) của game. Mỗi tính năng là một bảng riêng, mở từ nút nổi **Mod** ở góc phải màn hình.

> Đây là mod do người chơi tự làm, **không phải sản phẩm chính thức** và không liên quan tới tác giả game.
> Mod chỉnh trực tiếp dữ liệu nhân vật trong lượt chơi: hãy sao lưu save trước khi dùng.

## Lời cảm ơn

Xin chân thành cảm ơn **Hải Quân** ([vuhaiquan2001](https://vuhaiquan2001.itch.io/myriad-fates-path-to-immortality)),
tác giả của Vạn Kiếp Tu Tiên (*Myriad Fates: Path to Immortality*). Anh đã tự làm ra một thế giới tu tiên rất công phu,
và còn mở hẳn API mod, có tài liệu và mod mẫu đầy đủ. Mod này chỉ có được nhờ những công cụ đó.

- Chơi trên web: <https://van-kiep-tu-tien.vuhaiquan2k1.workers.dev/>
- Wiki của game: <https://wiki-myriad-fate.vuhaiquan2k1.workers.dev>
- Bản Windows (itch.io): <https://vuhaiquan2001.itch.io/myriad-fates-path-to-immortality>
- Cộng đồng Discord: <https://discord.gg/4F8G4uQbUX>

Nếu thấy game hay, hãy ủng hộ tác giả qua trang itch.io hoặc mục Ủng hộ trong game.

## Tính năng

| Bảng | Công dụng |
| --- | --- |
| 🪟 Cửa sổ riêng | Mở mọi bảng trong một cửa sổ trình duyệt riêng, kê cạnh game thay vì che lên game |
| 💎 Tài nguyên | Linh thạch, cống hiến, thọ nguyên (không giới hạn, số lớn viết gọn) |
| 📊 Chỉ số & thân thể | Cộng chỉ số, hồi phục thương thế, đặt lại số lần dùng đan |
| ⚡ Tu luyện | Hệ số tu luyện, nhảy thẳng số năm tu vi |
| ✨ Khởi đầu kiếp | Chọn linh căn và căn cốt; tự hỏi mỗi khi vào kiếp mới |
| 🌱 Linh căn | Đổi linh căn, có thể tô kín màu lưới kinh mạch |
| 🦴 Căn cốt | Đổi thể chất |
| 🌀 Ý cảnh | Đặt bậc từng đạo ý, chọn ý chính, thông thần, chọn nhánh |
| 🕳️ Kinh mạch | Thông kinh mạch, tô lại màu lưới, hồi lượt tẩy tủy |
| 🔥 Dị hỏa | Nhập thân bất kỳ ngọn dị hỏa nào, bậc tối đa, nâng phẩm, thêm hệ, xóa hỏa độc |
| 🎁 Thêm vật phẩm | Tìm và thêm bất kỳ vật phẩm nào |
| 🎒 Túi chứa đồ | Đeo túi trữ vật |
| 🔱 Thần khí | Mảnh phẩm 8 tấn công / hỗ trợ cho mọi hệ và mọi tổ hợp linh căn |
| 🧪 Linh bổ | Tâm pháp 1 ô, 14 loại × mọi hệ, mỗi món bổ một chỉ số |
| 🌊 Pháp bảo Thủy/Băng | Pháp bảo hệ Thủy / Băng cân bằng theo cảnh giới |
| 💞 Hào cảm NPC · 💒 Cầu tự · ⏳ Thọ nguyên NPC | Công cụ cho NPC |
| 🧙 Chỉnh NPC | Đổi cảnh giới, tư chất, linh căn, thể chất của người thân và bằng hữu; nâng cả nhóm ngang mình |
| 🐾 Ngự linh | Thu nhận ngự linh mọi loại (tư chất cao nhất), hoàn mỹ, chữa lành, nới ngự linh đại; chỉnh cảnh giới, tư chất, hệ, thiên phú, chiêu, gắn bó |
| 📸 Ảnh chụp nhân vật | Lưu mốc / xuất JSON nhân vật và nạp lại |
| 🎲 Trò chơi nhỏ | Cờ vây, Ô ăn quan: gợi ý hoặc tự chơi hộ để thắng / thua; Giải trận, Phá cơ quan: lộ đáp án hoặc tự giải; Câu cá, Việc vặt, Đám trẻ: tự làm hộ; Truy tung, Tiềm hành, Điều tra, Tranh đoạt: lộ đáp án hoặc tự làm; Sòng bạc (tự bật): gợi ý / thắng hộ |

Mảnh do Trainer đặt vào kinh mạch **không bao giờ sinh nghịch**, được luyện hóa trọn ngay và không cần cảnh giới
(`src/core/placement.js`).

## Cài đặt

1. Tải `tien_trainer.zip` ở mục **Releases** của kho này.
2. Trong game mở **Cấu hình → Mods**, cài tệp zip rồi bật mod.
   Bản Windows: chép zip vào thư mục mod (**Cấu hình → Mods → Mở thư mục mod**), mod mới tìm thấy sẽ ở trạng thái tắt.
3. Mở nút **Mod** ở góc phải để dùng các bảng.

### Cập nhật

Từ bản 1.0.2, mod tự cập nhật ngay trong game:

- Khi đang chơi, mod kiểm bản mới (6 giờ một lần). Có bản mới thì hỏi bạn: **Cập nhật ngay**, **Để sau** hoặc
  **Bỏ qua bản này**.
- Bảng **⬆️ Cập nhật** có nút kiểm tra bằng tay, nút cập nhật và nút **Về bản trước**.
- Bản tải về được kiểm kích thước và mã SHA-256 trước khi cài. Nếu bản mới không chạy được sau 3 lần mở game, mod tự
  quay về bản cũ.
- Lần chạy đầu, mod gắn đường dẫn cập nhật vào bản ghi của nó, nên nút **Kiểm bản mới** của game cũng dùng được.

Bản Windows cài từ thư mục mod thì vẫn cập nhật bằng cách chép zip mới vào thư mục.

Mỗi bản phát hành ghi rõ phiên bản game đã thử (`game_version` trong `mod.yaml`). Bản web luôn tự cập nhật nên mod
có thể hỏng sau khi game cập nhật. Muốn chơi ổn định thì nên dùng bản Windows.

## Wiki

Hướng dẫn cài đặt, cách dùng từng bảng (có ảnh) và hỏi đáp: <https://github.com/thaiho110/vktt-trainer-mod/wiki>.

## Phát triển

Cần Node.js 22 trở lên. Hai lệnh kiểm tra với game thật cần thêm Google Chrome.

```text
npm install              # cài js-yaml cho các công cụ
npm test                 # check + smoke
npm run check            # cú pháp, đường import, luật vật phẩm, phiên bản khớp nhau
npm run smoke            # chạy mod trong game giả lập: mở mọi bảng, bấm mọi nút
npm run gen              # sinh lại content/items/than_khi.yaml và linh_bo.yaml
npm run validate         # chạy bộ kiểm tra nội dung THẬT của game trên content/items (cần Chrome)
npm run test:placement   # kiểm tra luật đặt mảnh bằng code kinh mạch thật của game (cần Chrome)
npm run build            # đóng gói tien_trainer.zip
npm run dev              # cài bản đang sửa vào game đang mở rồi tải lại (thêm -- --watch: tự cài lại mỗi lần lưu)
```

`npm run dev` nói chuyện với Chrome qua cổng gỡ lỗi (mặc định 9222, đổi bằng `DEV_PORT`). Mở Chrome bằng
`--remote-debugging-port=9222 --user-data-dir=<hồ sơ riêng>` rồi vào game, hoặc thêm `-- --launch` để công cụ tự mở
một Chrome với hồ sơ riêng. Cài mod một lần bằng tay trước, sau đó mỗi lần lưu tệp là game tải lại với mã mới.

Cấu trúc:

```text
mod.yaml, main.js        khai báo mod và tệp chạy chính (ES module)
src/core/                truy cập game, action, vật phẩm, lưới kinh mạch
src/features/            mỗi tệp một bảng (liệt kê trong src/features/index.js)
src/ui/                  lớp bọc ui.kit của game
content/items/*.yaml     vật phẩm, game tự nạp và kiểm tra
tools/                   công cụ phát triển, kiểm thử, phát hành (không đóng vào zip)
docs/releases/           ghi chú từng phiên bản
```

Mã vật phẩm mới phải có dạng `item.tien_trainer_<tên>`. Chỉ một lỗi kiểm tra là game bỏ cả phần nội dung của mod,
nên hãy chạy `npm run validate` trước khi phát hành.

### Quy ước commit

Kho dùng [Conventional Commits](https://www.conventionalcommits.org/). Phiên bản và nhật ký thay đổi được tạo tự động
từ các commit:

| Commit | Phiên bản | Mục trong nhật ký |
| --- | --- | --- |
| `feat: …` | tăng số giữa (1.0.0 → 1.1.0) | Tính năng mới |
| `fix: …` | tăng số cuối (1.0.0 → 1.0.1) | Sửa lỗi |
| loại khác (`docs:`, `ci:`, `refactor:`…) | tăng số cuối | Thay đổi khác |
| dòng `Release-As: X.Y.Z` trong thân commit | đúng số đó | (không đổi) |
| `feat!: …` hoặc `BREAKING CHANGE` | tăng số đầu (1.0.0 → 2.0.0) | đánh dấu Thay đổi lớn |

Thêm một dòng `Vi: …` vào thân commit để có câu tiếng Việt cho nhật ký. Không có dòng đó thì nhật ký tiếng Việt
dùng câu tiếng Anh (commit cũ có thể bổ sung trong `docs/changelog-vi.json`).

### Nhánh và phát hành

| Nhánh | Vai trò |
| --- | --- |
| `beta` | nhánh mặc định: mọi pull request vào đây |
| `main` | nhánh phát hành: chỉ nhận PR `beta → main`; mỗi lần gộp là một bản phát hành |

Không nhánh nào cho push thẳng. Cả hai cần CI (`Check (Node 22)`, `Check (Node 24)`) đạt. PR `beta → main` phải gộp
bằng **Create a merge commit**.

Phát hành không cần sửa phiên bản bằng tay:

1. Gộp PR vào `beta`. Sau mỗi lần push, bot giữ một PR **`chore(release): vX.Y.Z`** (`release/next → beta`): tăng phiên
   bản và viết `CHANGELOG.md`, `CHANGELOG.vi.md`, `docs/releases/vX.Y.Z.md`.
2. Gộp PR đó. Bot mở tiếp **`Release vX.Y.Z`** (`beta → main`).
3. Gộp nó. Tag `vX.Y.Z` và GitHub Release kèm `tien_trainer.zip` được tạo.

### Quy trình tự động (GitHub Actions)

| Workflow | Khi nào | Làm gì |
| --- | --- | --- |
| **CI** (`ci.yml`) | mỗi lần push vào `beta`/`main`, mỗi PR | `check` và `smoke` trên Node 22 và 24, kiểm tra tệp sinh tự động đã cập nhật, đóng gói zip; với PR vào `main`, kiểm tra PR đến từ `beta` |
| **Release PR** (`release-pr.yml`) | mỗi lần push vào `beta` | giữ PR `chore(release)` rồi PR `Release` (bước 1–2 ở trên) |
| **Publish release** (`publish.yml`) | mỗi lần push vào `main`, hoặc chạy tay cho tag có sẵn | gắn tag phiên bản và đăng GitHub Release kèm zip |
| **Claude Code** (`claude.yml`) | `@claude` trong issue hoặc bình luận PR, bởi người có quyền ghi | Claude trả lời, review hoặc sửa code |
| **Claude Code Review** (`claude-code-review.yml`) | mỗi PR vào `beta` | Claude review PR bằng bình luận trên từng dòng |

Hai workflow Claude cần [Claude GitHub App](https://github.com/apps/claude) trên kho và secret `CLAUDE_CODE_OAUTH_TOKEN`
(`claude setup-token`). Ghi chú dự án cho Claude nằm trong [CLAUDE.md](CLAUDE.md).

Nhật ký thay đổi: [CHANGELOG.vi.md](CHANGELOG.vi.md) · [CHANGELOG.md](CHANGELOG.md) (tiếng Anh).
