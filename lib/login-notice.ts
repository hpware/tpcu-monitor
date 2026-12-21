export const loginNotices = {
  "login": "登入失敗，請稍後再試。",
  "group": "此帳號沒有管理權限。",
  "provider": "無法連線至登入服務，請稍後再試。",
  "flow": "登入要求已失效，請重新登入。",
  "client": "登入服務拒絕了用戶端憑證。",
  "exchange": "無法完成登入授權，請重新登入。",
  "signature": "無法驗證登入憑證的簽章。",
  "profile": "無法取得帳號群組資料。",
  "session": "無法建立登入工作階段。"
} as const
export type LoginNotice = keyof typeof loginNotices
