import { getServerI18n } from "@/lib/i18n/server";

export const metadata = { title: "Kebijakan Privasi" };

export default async function PrivacyPage() {
  const { locale } = await getServerI18n();
  if (locale === "en") {
    return (
      <article>
        <h1>Privacy Policy</h1>
        <p>Personal edition · last updated December 2026</p>
        <h2>1. Data processed</h2>
        <ul>
          <li>Owner account: email, password hash (scrypt), name and language preference.</li>
          <li>Content: uploaded videos, extracted audio, transcripts, clips, subtitles and captions.</li>
          <li>Operational data: sessions, IP address, user agent and job history.</li>
        </ul>
        <h2>2. Purpose</h2>
        <p>
          Data is used only to operate the personal workspace: transcription, AI analysis, video rendering,
          security and troubleshooting. Personal data is never sold.
        </p>
        <h2>3. Third-party AI providers</h2>
        <p>
          When configured, audio may be sent to OpenAI for transcription and text generation. If no API key is
          present, the app runs in labelled demo mode and no audio leaves your server. Provider usage is governed
          by that provider's own privacy policy.
        </p>
        <h2>4. Storage</h2>
        <p>
          Files are stored in the configured local storage (or object storage). The SQLite database lives in the
          data directory. Deleting a project or account removes the related database rows and media files.
        </p>
        <h2>5. Security</h2>
        <p>
          The app uses httpOnly session cookies with hashed tokens, scrypt password hashing, ownership checks on
          every query and media path, and API keys that never reach the browser. On Supabase, Row Level Security
          adds a database-level boundary.
        </p>
        <h2>6. Retention and control</h2>
        <p>
          You control your data through the app. Delete projects or the owner account at any time from Settings.
          Back up the data and storage folders before major changes.
        </p>
      </article>
    );
  }
  return (
    <article>
      <h1>Kebijakan Privasi</h1>
      <p>Edisi personal · terakhir diperbarui Desember 2026</p>
      <h2>1. Data yang diproses</h2>
      <ul>
        <li>Akun pemilik: email, hash kata sandi (scrypt), nama, dan preferensi bahasa.</li>
        <li>Konten: video yang diunggah, audio hasil ekstraksi, transkrip, klip, subtitle, dan caption.</li>
        <li>Data operasional: sesi, alamat IP, user agent, dan riwayat pekerjaan.</li>
      </ul>
      <h2>2. Tujuan</h2>
      <p>
        Data hanya digunakan untuk menjalankan ruang kerja pribadi: transkripsi, analisis AI, render video,
        keamanan, dan penelusuran masalah. Data pribadi tidak pernah dijual.
      </p>
      <h2>3. Penyedia AI pihak ketiga</h2>
      <p>
        Jika dikonfigurasi, audio dapat dikirim ke OpenAI untuk transkripsi dan pembuatan teks. Jika tidak ada
        kunci API, aplikasi berjalan dalam mode demo bertanda dan tidak ada audio yang keluar dari server Anda.
        Pemakaian penyedia tunduk pada kebijakan privasi penyedia tersebut.
      </p>
      <h2>4. Penyimpanan</h2>
      <p>
        File disimpan pada penyimpanan lokal (atau object storage) yang dikonfigurasi. Database SQLite berada di
        folder data. Menghapus proyek atau akun akan menghapus baris database dan file media terkait.
      </p>
      <h2>5. Keamanan</h2>
      <p>
        Aplikasi memakai cookie sesi httpOnly dengan token yang di-hash, hash kata sandi scrypt, pemeriksaan
        kepemilikan pada setiap query dan jalur media, serta API key yang tidak pernah dikirim ke browser. Pada
        Supabase, Row Level Security menambahkan batas keamanan di level database.
      </p>
      <h2>6. Retensi dan kendali</h2>
      <p>
        Anda mengendalikan data melalui aplikasi. Hapus proyek atau akun kapan saja dari Pengaturan. Cadangkan
        folder data dan storage sebelum perubahan besar.
      </p>
    </article>
  );
}
