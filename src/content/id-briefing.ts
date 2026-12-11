import type { Briefing } from "./types.ts";

export const idBriefing: Briefing = {
  title: "Ringkasan Singkat",
  classification: "Versi singkat · sekitar 1 menit",
  subtitle: "Pengalaman, proyek pilihan, teknologi yang saya pakai, dan kontak, dalam satu halaman.",
  entry: {
    heading: "Mau lihat yang mana?",
    intro:
      "Lihat ringkasan singkat tentang pengalaman dan proyek saya, atau langsung jelajahi seluruh portofolio.",
    briefing: {
      title: "Ringkasan Singkat",
      time: "Sekitar 1 menit.",
      body: "Gambaran cepat soal pengalaman kerja, proyek pilihan, teknologi yang saya pakai, dan cara menghubungi saya.",
      action: "Baca ringkasan",
    },
    dossier: {
      title: "Portofolio Lengkap",
      body: "Pengalaman kerja, proyek, kemampuan teknis, pendidikan, dan catatan soal cara saya membangun frontend.",
      action: "Jelajahi Portofolio",
    },
  },
  identity: {
    heading: "Tentang saya",
    employer: "PT Transportasi Jakarta (Transjakarta)",
    summary:
      "Saya fokus membangun interface untuk aplikasi dengan banyak data dan workflow. Saat ini saya mengerjakan frontend dashboard staf Transjakarta, yang dipakai untuk menangani laporan warga serta memantau SLA dan transaksi. Sehari-hari saya pakai React dan TypeScript, dengan TanStack Query untuk server state.",
  },
  snapshot: {
    heading: "Sekilas karier",
    roleLabel: "Posisi sekarang",
    educationLabel: "Pendidikan",
    focusLabel: "Fokus",
    focus: "Interface operasional dan admin dengan banyak data",
    ecosystemLabel: "Stack utama",
    ecosystem: "React, TypeScript, TanStack Query",
  },
  achievement: {
    heading: "Sorotan pekerjaan",
    lead: "Dashboard staf di balik layanan penumpang Transjakarta. Bagian yang saya kerjakan sengaja saya pisahkan dari cakupan produknya.",
    responsibilities: {
      heading: "Yang saya kerjakan",
      items: [
        "Satu-satunya Frontend Engineer di squad, bersama lima Backend Engineer dan dua Mobile Engineer.",
        "Membangun dashboard dengan React dan TypeScript, dari tabel data sampai layar workflow staf.",
        "Menyusun kode per area fitur, jadi satu domain bisa diubah tanpa mengganggu yang lain.",
        "Mengatur tampilan per role, serta server state dengan TanStack Query (loading, error, refetch).",
      ],
    },
    capabilities: {
      heading: "Cakupan produk",
      note: "Ini cakupan produknya secara keseluruhan, bukan semuanya hasil kerja saya.",
      items: [
        "Laporan warga",
        "Monitoring SLA",
        "Monitoring transaksi",
        "TJ Pass B2B dan B2C",
        "Backoffice marketing dan loyalitas",
        "Tiket, engagement, dan workflow operasional lainnya",
      ],
    },
    context: {
      heading: "Konteks pemakaian",
      items: [
        "Dipakai tim yang mengurus operasional transportasi publik Jakarta.",
        "Menjembatani aplikasi penumpang dan operasional lapangan, bukan menggantikannya.",
      ],
    },
  },
  projects: {
    heading: "Proyek pilihan",
    roleLabel: "Peran",
    stackLabel: "Stack",
    transjakarta: {
      description: "Dashboard staf untuk operasional di balik layanan penumpang Transjakarta.",
      role: "Satu-satunya Frontend Engineer",
    },
    mern: {
      description: "Proyek full-stack untuk layanan cetak online beserta dashboard-nya.",
    },
  },
  strengths: {
    heading: "Keahlian teknis",
    groups: [
      {
        heading: "Frontend",
        items: ["TypeScript", "React", "TanStack Query untuk server state", "React Router"],
      },
      {
        heading: "Dashboard & tabel data",
        items: [
          "React Table",
          "Tabel sebagai area kerja utama staf",
          "State loading, kosong, dan error",
        ],
      },
      {
        heading: "Struktur UI",
        items: [
          "Tampilan sesuai role",
          "Kode per domain dan area fitur",
          "Komponen yang bisa dipakai ulang",
        ],
      },
      {
        heading: "Backend",
        items: ["Node dan Express", "MongoDB", "Satu proyek full-stack MERN (diarsipkan)"],
      },
      {
        heading: "Tools sehari-hari",
        items: ["Vite", "Tailwind CSS", "ESLint dan Prettier", "Git"],
      },
    ],
  },
  contact: {
    heading: "Kontak",
    body: "Ada pertanyaan atau mau ngobrol soal posisi? Hubungi saya lewat email atau LinkedIn.",
    emailAction: "Kirim email",
    sheetLink: "Lihat halaman kontak",
  },
  closing: {
    heading: "Mau lihat lebih jauh?",
    body: "Ini baru gambaran singkat. Jelajahi portofolio lengkap untuk melihat lebih banyak tentang pekerjaan, proyek, dan pengalaman engineering saya.",
    action: "Buka Portofolio Lengkap",
  },
};
