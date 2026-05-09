// -------------------------------------------------------------------
// STATIC DATA - Replace with API call once CORS is resolved
// Source: GET https://marutitv.com/api/v1/schedules
// -------------------------------------------------------------------
export const STATIC_SCHEDULES = [
  {
    id: "6917b92653d4c6f42a4b3fd1",
    leagueName: "ALL IN ONE",
    mode: "STREAM",
    dateTime: "2025-11-14T22:41:00.000Z",
    meetingId: "2121262608",
    meetingPassword: "2525",
    meetingPinUsername: "1",
    defaultMeeting: false,
    createdOn: "2025-11-14T23:20:06.323Z",
    modifiedOn: "2025-11-14T23:20:06.323Z",
    published: true,
    live: true,
    score: false,
    audio: false,
    platforms: ["ALL"],
    clientId: "MmJsVvCnTGueeme5Id2Nhw",
    clientSecret: "uOKiqm4dZBgb8kU000bfQK3nMR9I4wBV",
  },
  {
    id: "6917ba9a53d4c6f42a4b3fe3",
    leagueName: "ALL IN ONE 2",
    mode: "STREAM",
    dateTime: "2025-11-14T22:41:00.000Z",
    meetingId: "2121262609",
    meetingPassword: "2525",
    meetingPinUsername: "1",
    defaultMeeting: false,
    createdOn: "2025-11-14T23:26:18.856Z",
    modifiedOn: "2025-11-14T23:26:18.856Z",
    published: true,
    live: true,
    score: false,
    audio: false,
    platforms: ["ALL"],
    clientId: "MmJsVvCnTGueeme5Id2Nhw",
    clientSecret: "uOKiqm4dZBgb8kU000bfQK3nMR9I4wBV",
  },
];

// -------------------------------------------------------------------
// HARDCODED SIGNATURE - Replace with API call once CORS is resolved
// Source: GET https://marutitv.com/api/v1/auth/zoom/sdk
// This token has an expiry - refresh from the API when CORS is resolved.
// -------------------------------------------------------------------
export const HARDCODED_SIGNATURE =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzZGtLZXkiOiJNbUpzVnZDblRHdWVlbWU1SWQyTmh3Iiwicm9sZSI6MCwiaWF0IjoxNzc0NDYxOTg5LCJleHAiOjE3NzQ0NzI3ODksImFwcEtleSI6Ik1tSnNWdkNuVEd1ZWVtZTVJZDJOaHciLCJ0b2tlbkV4cCI6MTc3NDQ2OTE4OX0.0izOlFngUjGoe5msztj-7SuEy5oBqSI_B7rDEMWIJCA";
