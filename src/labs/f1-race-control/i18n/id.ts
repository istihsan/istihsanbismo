import { idReplay } from "./id-replay.ts";
import { idTelemetry } from "./id-telemetry.ts";
import { idWorkspace } from "./id-workspace.ts";
import type { F1Copy } from "./types.ts";

export const id: F1Copy = {
  locale: "id-ID",
  product: "F1 Race Control",
  historicalData: "Data Historis",
  backToPortfolio: "Kembali ke Portofolio",
  description:
    "Jelajahi data sesi Formula 1 dari musim sebelumnya, mulai dari informasi pembalap hingga detail balapan.",
  footer: {
    prefix: "Data historis disediakan oleh",
    source: "OpenF1",
    disclaimer:
      "Proyek independen untuk penggemar motorsport. Tidak berafiliasi dengan Formula 1, FIA, atau Formula One Management.",
  },
  explorer: {
    title: "Penjelajah Sesi",
    seasonHeading: "Pilih Musim",
    eventHeading: "Pilih Grand Prix",
    sessionHeading: "Pilih Sesi",
    scheduleCaption: "Jadwal Sesi",
    sessionPrompt: "Pilih Grand Prix untuk melihat jadwal sesinya.",
    open: "Buka Sesi",
    openHint: "Pilih sesi untuk membuka ruang kerjanya.",
    emptySeason: (year) => `Belum ada event yang dipublikasikan untuk ${year}.`,
    viewSeason: (year) => `Lihat musim ${year}`,
    emptySessions: "OpenF1 belum mencantumkan sesi untuk event ini.",
    events: (count) => `${count} event`,
    sessions: (count) => `${count} sesi`,
  },
  labels: {
    season: "Musim",
    circuit: "Sirkuit",
    location: "Lokasi",
    date: "Tanggal",
    localTime: "Waktu setempat",
    cancelled: "Dibatalkan",
    upcoming: "Mendatang",
  },
  workspace: {
    backToExplorer: "Penjelajah Sesi",
    eventUnavailable: "Nama event tidak tersedia.",
    dataHeading: "Data Sesi",
    cancelled:
      "Sesi ini dibatalkan, jadi OpenF1 tidak punya data timing, race control, cuaca, maupun pit stop untuk sesi ini.",
    upcoming:
      "Sesi ini belum berlangsung. Data timing, race control, cuaca, dan pit stop akan muncul di sini setelah OpenF1 merilisnya.",
  },
  states: {
    loading: "Memuat…",
    loadingSession: "Memuat sesi…",
    retry: "Coba lagi",
    retrying: "Mencoba lagi…",
    error: "Tidak tersedia",
    errors: {
      network: "Tidak dapat terhubung ke OpenF1. Periksa koneksi Anda, lalu coba lagi.",
      "rate-limited": "OpenF1 sedang membatasi permintaan. Tunggu sebentar, lalu coba lagi.",
      restricted:
        "OpenF1 menolak permintaan ini. Akses gratis dapat dibatasi saat sesi sedang berlangsung; coba lagi nanti.",
      "invalid-response": "OpenF1 mengirim data yang tidak dapat dibaca halaman ini. Coba lagi nanti.",
      http: (status) =>
        `Terjadi kesalahan di OpenF1${status === null ? "" : ` (HTTP ${status})`}. Coba lagi nanti.`,
    },
  },
  sessionNotFound: {
    title: "Sesi tidak ditemukan",
    body: "Sesi ini tidak ada di OpenF1. Periksa tautannya, atau pilih sesi dari penjelajah.",
  },
  sessionUnavailable: { title: "Sesi tidak tersedia" },
  notFound: {
    title: "Halaman tidak ditemukan",
    body: "Alamat ini bukan bagian dari F1 Race Control.",
    action: "Buka Penjelajah Sesi",
  },
  ...idWorkspace,
  ...idReplay,
  ...idTelemetry,
};
