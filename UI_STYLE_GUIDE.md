# YEP Gift: UI Style Guide

Giao diện lấy từ tờ vé lô tô: nền đỏ phủ kín, vé trắng, con số thật to. Dùng tài liệu này khi dựng hoặc sửa bất kỳ màn hình nào của YEP Gift.

## Ba nguyên tắc
1. **Bàn cuối phòng phải đọc được.** Trên màn quay số, con số dùng `.big-number`, tên người dùng `.name-hero`. Không có chữ nào dưới 16px.
2. **Mỗi màn hình một nút chính.** Quay số, rồi Đã trao quà. Mọi thứ khác là nút viền hoặc liên kết.
3. **Thao tác nguy hiểm đứng riêng.** Đặt lại lượt quay và Khôi phục danh sách nằm trong menu Dữ liệu, luôn hỏi lại.

## Luồng quay số
Màn chờ có vé và bảng số. Bấm **Quay số**, hoặc bấm thẳng một ô trên bảng. Màn công bố thay toàn bộ. Bấm **Đã trao quà**, ô đó chuyển vàng và trở lại màn chờ.

## Màu
- `stage` phủ kín màn quay số. Trên trang Setup, `stage` chỉ dùng cho nút chính, số quà và tab đang mở.
- `gold` nghĩa là hành động chính trên sân khấu, hoặc số đã trao. Chữ trên `gold` luôn là `ink`.
- `jade` nghĩa là người trao quà, không dùng cho việc khác.
- Màu phẳng, không chuyển sắc, không quầng sáng.

## Chữ
- **Dela Gothic One** cho con số, tên người và tên ứng dụng. Có đủ dấu tiếng Việt, giữ giãn dòng từ 1.2 trở lên cho tên để dấu không chạm nhau.
- **Be Vietnam Pro** cho phần còn lại.
- Viết hoa đầu câu. Không viết hoa cả dòng, không kéo giãn chữ.

## Lời văn
Câu ngắn, động từ trước: "Quay số", "Đã trao quà", "Mời bất kỳ ai lên trao". Lỗi nói rõ chuyện gì xảy ra và làm gì tiếp: "Mật khẩu không đúng. Nhập lại nhé." Không nhắc tên kỹ thuật như Neon hay Worker trên màn quay số.

## Hình khối
- Vé có đường xé nét đứt và hai khuyết tròn. Chỉ dùng cho kết quả quay và màn chờ.
- Vé và bảng số có bóng phẳng `shadow-ticket`. Trên trang Setup không dùng bóng, trừ menu nổi.
- Bo góc: `radius-lg` cho vé và khung, `radius-md` cho nút và ô nhập, `radius-sm` cho ô số và nhãn.

## Chuyển động
Khi quay, con số trên vé cuộn như máy quay số, cùng lúc một ô sáng đỏ nhảy ngẫu nhiên trên bảng theo đúng các số đó và để lại vệt vàng. Cả hai chậm dần, dừng ở cùng một số sau khoảng 4 giây, rồi tung pháo giấy một lần. Thứ tự các số và nhịp quay nằm trong `src/utils/spin.ts`. Khi máy bật Giảm chuyển động, hiện thẳng kết quả.

## Âm thanh
Âm thanh tạo bằng Web Audio trong `src/utils/sound.ts`, không có file kèm theo. Mỗi việc một tiếng: bắt đầu quay (sáo trượt), đang quay (mộc cầm và trống), trúng số (kèn, chũm chọe, vỗ tay), Đã trao quà (chuông), Hoàn tác (tiếng nảy). Nút "Âm thanh bật" tắt được tất cả ngay lập tức.

## Tiếp cận
- Vòng focus dày 3px: `ticket` trên nền `stage`, `ink` trên nền sáng.
- Trạng thái luôn có chữ hoặc lỗ bấm vé kèm màu.
- Vùng bấm tối thiểu 44px.

## Biểu tượng
Dùng Lucide, bộ đang có trong ứng dụng, nét 2.2px, luôn đi kèm chữ trừ nút đóng. Không dùng emoji. Chưa có logo riêng, tên ứng dụng viết bằng Dela Gothic One.

## Bảng màu

Khai báo trong `src/index.css` (`@theme`). Tailwind sinh sẵn class như `bg-stage`, `text-ink-muted`.

| Tên | Mã | Dùng cho |
| --- | --- | --- |
| `stage` | `#c4122d` | Nền màn quay số; nút chính, số quà, tab đang mở ở Setup |
| `stage-deep` | `#8f0a1e` | Thanh trên và dưới của màn quay số, bóng vé |
| `ticket` | `#ffffff` | Vé, bảng số, nền Setup |
| `paper` | `#f7f1ef` | Ô số chưa quay, khung sửa, đầu bảng |
| `line` | `#e2d3cf` | Đường kẻ, đường xé vé |
| `field-line` | `#8c6f74` | Viền ô nhập và nút viền |
| `ink` | `#2b0b12` | Chữ chính |
| `ink-muted` | `#6b4b51` | Chữ phụ |
| `gold` | `#ffc627` | Nút chính trên sân khấu, số của người đã nhận quà |
| `gold-deep` | `#d99a00` | Cạnh dưới nút vàng |
| `gold-soft` | `#fff0c2` | Nhãn Chưa trao, khung Trao tự do |
| `jade` | `#0a6650` | Khung người trao quà |
| `jade-soft` | `#ddf1ea` | Nhãn người trao trong bảng |
| `danger` | `#a3172b` | Lỗi và thao tác xóa |

Bo góc: `sm` 6px, `md` 10px, `lg` 18px. Bóng: `shadow-ticket`, `shadow-menu`.

## Thành phần

| Thành phần | Nằm ở |
| --- | --- |
| Nút: `.btn` kèm `.btn-gold`, `.btn-red`, `.btn-line`, `.btn-ghost`, `.btn-danger` | `src/index.css` |
| Nhãn `.tag-*`, nút lọc `.chip`, ô nhập `.input`, bảng `.list` | `src/index.css` |
| Bảng số của mọi người | `src/components/NumberBoard.tsx` |
| Vé kết quả | `src/components/ResultTicket.tsx` |
| Khung sửa bên phải | `src/components/EditorPanel.tsx` |
| Hộp tải danh sách lên | `src/components/ImportPeopleDialog.tsx` |
| Menu Dữ liệu | `src/components/DataMenu.tsx` |
| Hộp thoại và hộp hỏi lại | `src/components/Dialog.tsx` |

Font đóng gói trong `src/assets/fonts`, không tải từ Google.
