// =========================================================================
//  TRAINER - ENUMS
//  Convention: key = the game's id upper-cased ('ngu_hanh' -> NGU_HANH), value = display label.
//  helper.enumIds / enumLabels turn them back into game ids.
// =========================================================================

// Các mốc Đại Cảnh Giới (index = nhanVat.canhGioi)
export const GREAT_REALM = Object.freeze({
  PHAM_NHAN: 'Phàm Nhân',
  LUYEN_KHI: 'Luyện Khí',
  TRUC_CO: 'Trúc Cơ',
  KET_DAN: 'Kết Đan',
  NGUYEN_ANH: 'Nguyên Anh',
  HOA_THAN: 'Hóa Thần',
  // Extend more if wanted, but the game only has 6 types of Great Realm.
});

// Các mốc Tiểu Cảnh Giới (index = nhanVat.tieuCanhGioi)
export const MINOR_REALM = Object.freeze({
  SO_KY: 'Sơ Kỳ',
  TRUNG_KY: 'Trung Kỳ',
  HAU_KY: 'Hậu Kỳ',
  DAI_VIEN_MAN: 'Đại Viên Mãn',
  // Extend more if wanted, but the game only has 4 types of Minor Realm.
});

// Các mốc Linh Căn (nhanVat.linhCan.pham, không kèm tiền tố "linh_can.").
// Value = nhãn dự phòng; tên thật lấy từ TT.content.linhCan khi có.
export const SPIRIT_ROOT = Object.freeze({
  VO: 'Vô Linh Căn',
  TAP: 'Tạp Linh Căn',
  NGU_HANH: 'Ngũ Hành Linh Căn',
  SONG: 'Song Linh Căn',
  BIEN_DI: 'Biến Dị Linh Căn',
  THIEN: 'Thiên Linh Căn',
  // Extend more if wanted, but the game only has 6 types of Spirit Root.
});

// Các thuộc tính chỉ số của nhân vật (nhanVat.chiSo)
export const CHARACTER_TRAITS = Object.freeze({
  CAN_COT: 'Căn Cốt',
  DAO_TAM: 'Đạo Tâm',
  KHI_VAN: 'Khí Vận',
  NGO_TINH: 'Ngộ Tính',
  TAM_MA: 'Tâm Ma',
  THAN_PHAP: 'Thân Pháp',
  THAN_THUC: 'Thần Thức',
  // Extend more if wanted, but the game only has 7 types of Character Traits.
});

// Các hệ ngũ hành (Five Elements)
export const FIVE_ELEMENTS = Object.freeze({
  KIM: 'Kim',
  MOC: 'Mộc',
  THUY: 'Thủy',
  HOA: 'Hỏa',
  THO: 'Thổ',
  // Extend more if wanted, but the game only has 5 types of Five Elements.
});

// Các hệ biến dị (Mutation Types) — chỉ những hệ dùng được cho Biến Dị Linh Căn.
export const MUTATION_TYPES = Object.freeze({
  LOI: 'Lôi',
  BANG: 'Băng',
  PHONG: 'Phong',
  AM: 'Ám',
  // Extend more if wanted, but the game only has 4 types of Mutation Types.
});

// Hệ khác chỉ xuất hiện trên vật phẩm (không phải hệ linh căn).
export const OTHER_ELEMENTS = Object.freeze({
  VO_SAC: 'Vô Sắc',
});

// Giá trị handler trả về cho game. 'khong_tick' = không làm trôi thời gian / không kích hoạt sự kiện.
export const UPDATE_TICK = Object.freeze({
  ZERO: 'khong_tick',
  // Extend more if wanted, but the game only has 1 type of Update Tick.
});
