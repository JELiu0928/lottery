// 改完存檔、重新整理頁面就會生效，不用重新編譯
window.LOTTERY_CONFIG = {
  title: '尾牙大樂透',
  maxNumber: 39,
  // 測試用號碼，依開出順序排列；在產票工具按過「套用到開獎動畫」，就改用那組號碼
  numbers: [22, 3, 31, 15, 8],
  // 可以觸發抽獎的按鍵；多數簡報筆的「下一頁」送出的是 PageDown
  drawKeys: ['Space', 'PageDown'],
};
