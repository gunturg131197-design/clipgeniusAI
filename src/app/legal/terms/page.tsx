import { getServerI18n } from "@/lib/i18n/server";

export const metadata = { title: "Ketentuan Penggunaan" };

export default async function TermsPage() {
  const { locale } = await getServerI18n();
  if (locale === "en") {
    return (
      <article>
        <h1>Terms of Use</h1>
        <p>Personal edition · last updated December 2026</p>
        <h2>1. Personal use</h2>
        <p>
          ClipGenius AI is a private application operated by its owner. There is no public registration,
          subscription, credit system or in-app payment. Access is limited to the single owner account.
        </p>
        <h2>2. Your content and rights</h2>
        <ul>
          <li>You must own or have permission to process every video, audio file and logo you upload.</li>
          <li>You are responsible for complying with platform terms (TikTok, Instagram, YouTube, LinkedIn, X).</li>
          <li>Automated downloads from third-party platforms may require yt-dlp and lawful access.</li>
        </ul>
        <h2>3. External services and costs</h2>
        <p>
          AI providers such as OpenAI may charge for API usage according to their own pricing. The application
          has no internal credit system; usage is limited only by server capacity, storage and provider quotas.
        </p>
        <h2>4. Estimates, not guarantees</h2>
        <p>
          Virality scores are AI estimates. They are not a guarantee of views, revenue or virality. Always review
          content before publishing.
        </p>
        <h2>5. No warranty</h2>
        <p>
          The application is provided as-is for personal use. Back up your database and media files regularly.
        </p>
        <h2>6. Account deletion</h2>
        <p>
          Deleting the owner account removes projects, clips, transcripts and stored media, and returns the app to
          the first-run setup screen.
        </p>
      </article>
    );
  }
  return (
    <article>
      <h1>Ketentuan Penggunaan</h1>
      <p>Edisi personal · terakhir diperbarui Desember 2026</p>
      <h2>1. Penggunaan pribadi</h2>
      <p>
        ClipGenius AI adalah aplikasi pribadi yang dioperasikan oleh pemiliknya. Tidak ada registrasi publik,
        langganan, sistem kredit, atau pembayaran di dalam aplikasi. Akses hanya untuk satu akun pemilik.
      </p>
      <h2>2. Konten dan hak Anda</h2>
      <ul>
        <li>Anda harus memiliki atau memperoleh izin untuk memproses setiap video, audio, dan logo yang diunggah.</li>
        <li>Anda bertanggung jawab mematuhi ketentuan platform (TikTok, Instagram, YouTube, LinkedIn, X).</li>
        <li>Pengunduhan otomatis dari platform pihak ketiga memerlukan alat seperti yt-dlp dan akses yang sah.</li>
      </ul>
      <h2>3. Layanan eksternal dan biaya</h2>
      <p>
        Penyedia AI seperti OpenAI dapat menagih pemakaian API sesuai tarif mereka. Aplikasi ini tidak memiliki
        sistem kredit internal; penggunaan hanya dibatasi kapasitas server, penyimpanan, dan kuota penyedia.
      </p>
      <h2>4. Estimasi, bukan jaminan</h2>
      <p>
        Skor viral adalah estimasi AI, bukan jaminan jumlah penonton, pendapatan, atau viralitas. Tinjau konten
        sebelum dipublikasikan.
      </p>
      <h2>5. Tanpa jaminan</h2>
      <p>
        Aplikasi disediakan apa adanya untuk penggunaan pribadi. Cadangkan database dan file media secara berkala.
      </p>
      <h2>6. Penghapusan akun</h2>
      <p>
        Menghapus akun pemilik akan menghapus proyek, klip, transkrip, dan media tersimpan, lalu mengembalikan
        aplikasi ke halaman setup awal.
      </p>
    </article>
  );
}
