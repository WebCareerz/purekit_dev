import { ArrowUp, ExternalLink } from "lucide-react";
import { DnsCopy } from "@/components/tools/DnsResults";
import { DNS_PROVIDERS, MIN_DNS_SUCCESS_PCT } from "@/lib/dns-speed-test";
import arabic from "@/i18n/dns/ar.json";
import { dnsMetadata } from "../../metadata";

export const generateMetadata = () => dnsMetadata("ar");

const comparison = [
  {
    id: "cloudflare",
    purpose: "للتصفّح دون تصفية المحتوى",
    source: "https://developers.cloudflare.com/1.1.1.1/setup/android/",
  },
  {
    id: "google",
    purpose: "للاستخدام العام ومقارنة الأداء",
    source: "https://developers.google.com/speed/public-dns/docs/using?hl=ar",
  },
  {
    id: "quad9",
    purpose: "لحجب النطاقات المعروفة بالتهديدات",
    source: "https://docs.quad9.net/services/",
  },
  {
    id: "adguard",
    purpose: "لحجب نطاقات الإعلانات والتتبّع",
    source: "https://adguard-dns.io/en/public-dns.html",
  },
];

function ProviderComparison() {
  const { copied, copyError } = arabic.tools["dns-speed-test"];
  return (
    <section id="dns-comparison" className="scroll-mt-20 space-y-4">
      <h2>أيهما أسرع على شبكتك، <bdi>1.1.1.1</bdi> أم <bdi>8.8.8.8</bdi>؟</h2>
      <p>
        قد يتفوّق Cloudflare على خط المنزل ويتقدّم Google على بيانات الهاتف.
        افتح «الخوادم» وأبقِ هذين الخيارين فقط، ثم اختر 10 استعلامات من «الخيارات».
        قارن نسبة النجاح أولًا ثم وسيط زمن الاستجابة. كرّر الجولة في وقت الاستخدام المعتاد
        قبل أن تغيّر إعدادات الراوتر.
      </p>
      <div className="rounded-xl border overflow-x-auto">
        <table className="w-full text-start text-sm max-md:block">
          <caption className="bg-muted/60 text-start px-4 py-3 font-semibold max-md:block">
            عناوين DNS للراوتر وأسماء المضيفين لأندرويد
          </caption>
          <thead className="max-md:sr-only">
            <tr className="border-y text-muted-foreground">
              <th scope="col" className="p-4 text-start">الخدمة ودليلها الرسمي</th>
              <th scope="col" className="p-4 text-start">IPv4 الأساسي</th>
              <th scope="col" className="p-4 text-start">IPv4 الثانوي</th>
              <th scope="col" className="p-4 text-start">اسم مضيف DNS الخاص</th>
            </tr>
          </thead>
          <tbody className="divide-y max-md:block">
            {comparison.map(({ id, purpose, source }) => {
              const provider = DNS_PROVIDERS.find((p) => p.id === id);
              if (!provider?.privateDnsHostname) throw new Error(`Missing DNS settings for ${id}`);
              return (
                <tr key={id} className="max-md:grid max-md:grid-cols-2 max-md:gap-3 max-md:p-4">
                  <th scope="row" className="text-start font-normal md:px-4 md:py-3 max-md:col-span-2">
                    <a href={source} className="inline-flex items-center gap-1 font-semibold" dir="ltr">
                      {provider.name} <ExternalLink aria-hidden className="size-3.5" />
                    </a>
                    <span className="block text-muted-foreground">{purpose}</span>
                  </th>
                  {[provider.ipv4Primary, provider.ipv4Secondary].map((ip, index) => (
                    <td key={ip} className="md:px-4 md:py-3">
                      <span className="block md:hidden text-xs text-muted-foreground">
                        {index === 0 ? "IPv4 الأساسي" : "IPv4 الثانوي"}
                      </span>
                      <code dir="ltr" className="select-all">{ip}</code>
                    </td>
                  ))}
                  <td className="md:px-4 md:py-3 max-md:col-span-2">
                    <span className="block md:hidden mb-1 text-xs text-muted-foreground">اسم مضيف DNS الخاص</span>
                    <DnsCopy
                      language="ar"
                      labels={{ copied, copyError }}
                      value={provider.privateDnsHostname}
                      label="نسخ"
                      kind="android_hostname"
                      placement="guide"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muted-foreground">
        يعرض الجدول إعدادات أربع خدمات شائعة. لمعرفة الأسرع، راجع نتيجة الاختبار على شبكتك.
        قد ترى بجوار AdGuard عبارة «التوقيت فقط». تظلّ إعداداته متاحة هنا، لكن الأداة لا تمنحه ترتيبًا
        لأن المتصفّح لا يستطيع التحقّق من محتوى الردّ.
      </p>
    </section>
  );
}

export default function ArabicDnsPage() {
  return (
    <article
      aria-label="دليل اختيار DNS وإعداده"
      className="mt-12 space-y-10 leading-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:leading-relaxed [&_h3]:font-semibold [&_a]:underline [&_a]:underline-offset-4 [&_a]:decoration-muted-foreground/60 [&_a:hover]:decoration-current [&_p]:max-w-4xl"
    >
      <ProviderComparison />

      <section className="space-y-4">
        <h2>كيف تقرأ نتيجة اختبار سرعة DNS؟</h2>
        <p>
          عندما تفتح موقعًا، يبحث جهازك عن عنوانه باستخدام DNS. تقيس الأداة الوقت الذي يستغرقه متصفّحك
          لإرسال طلب عبر HTTPS واستلام الرد. ترسل طلبًا أوليًا لتهيئة الاتصال بكل خادم وتستبعده من الحساب.
          قد تختلف النتيجة عند استخدام خدمة DNS الخاصة بالنظام، لأن طريقة الاتصال قد تختلف.
        </p>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <h3>متى أختار الوضع الشائع أو المخصّص؟</h3>
            <p>
              ابدأ بالوضع الشائع لمقارنة مجموعة المواقع نفسها. إذا كان البطء يخص مواقع معيّنة،
              اختر «مخصّص» وأدخل أسماء النطاقات فقط، مثل <bdi>example.com</bdi>، من دون مسار الصفحة.
              أعد القياس بعد الانتقال من الواي فاي إلى بيانات الهاتف، وصدّر ملف CSV لكل شبكة قبل بدء جولة جديدة.
            </p>
            <p>
              يضيف وضع «دون تخزين مؤقت» أسماء فرعية عشوائية لتقليل أثر الإجابات المحفوظة.
              قد يجيب الخادم بأن الاسم غير موجود، وهو ردّ متوقّع في هذا الوضع. قارن النتائج داخل الوضع نفسه.
            </p>
          </div>
          <aside className="rounded-xl border bg-muted/30 p-5 space-y-3">
            <h3>مثال توضيحي من خمسة استعلامات</h3>
            <p>
              لنفترض أن أزمنة الردّ بالمللي ثانية كانت <bdi dir="ltr" className="font-mono">12، 14، 15، 16، 103</bdi>.
              الوسيط 15 والمتوسط 32. رفعت الاستجابة الأخيرة المتوسط، بينما ظلّ الوسيط أقرب إلى معظم القراءات.
              افتح صفّ الخادم لمراجعة كل طلب وقياس التذبذب بين الردود المتتالية.
            </p>
            <p>
              يتطلّب الترتيب ردودًا يمكن التحقق منها ونسبة نجاح لا تقل عن {MIN_DNS_SUCCESS_PCT}٪ بعد اكتمال الجولة.
              لذلك يُستبعد خادم نجح في 3 طلبات من 5 ولو كان وسيطه 12 مللي ثانية،
              ويتأهّل خادم نجح في 5 من 5 بوسيط 20 مللي ثانية.
            </p>
          </aside>
        </div>
      </section>

      <section id="android-dns" className="scroll-mt-20 space-y-4">
        <h2>ما الذي أكتبه في خانة اسم مضيف DNS الخاص على أندرويد؟</h2>
        <p>
          اكتب اسم المضيف وحده مثل <code dir="ltr">dns.google</code> لخدمة Google،
          أو <code dir="ltr">one.one.one.one</code> لخدمة Cloudflare العادية.
          اترك عناوين IP لخانات الراوتر. لا تلصق رابط DoH في هذه الخانة ولا تستخرج الاسم من الرابط،
          فقد يختلف اسم المضيف بين الخدمتين. انسخ الاسم المخصّص لأندرويد من الجدول مباشرةً.
        </p>
        <ol className="list-decimal ps-6 space-y-2 marker:font-semibold">
          <li>على أندرويد 9 أو أحدث، افتح الإعدادات وابحث عن «DNS الخاص» أو <bdi>Private DNS</bdi>. دوّن الخيار الحالي قبل تغييره.</li>
          <li>اختر «اسم مضيف مزوّد DNS الخاص»، والصق الاسم الذي نسخته ثم اضغط «حفظ».</li>
          <li>افتح موقعين مختلفين وجرّب تطبيقاتك المعتادة على الواي فاي وبيانات الهاتف. إذا اخترت Cloudflare، استخدم <a href="https://one.one.one.one/help/">صفحة التحقّق من الاتصال</a> لمعرفة ما إذا كان المتصفح يستخدم خدمتها.</li>
        </ol>
        <h3>حلّ مشكلة «يتعذّر الاتصال بخادم DNS الخاص»</h3>
        <p>
          ارجع إلى «تلقائي» واحفظ الإعداد. إذا عاد التصفح، راجع اسم المضيف بحثًا عن مسافات أو أخطاء،
          ثم جرّبه على شبكة أخرى. إذا نجح على بيانات الهاتف فقط، فقد تكون المشكلة مرتبطة بشبكة الواي فاي.
          في شبكة عامة، أكمل تسجيل الدخول إلى الشبكة أولًا. إذا استمر العطل حتى مع «تلقائي»، تحقّق من اتصال الشبكة نفسه.
        </p>
        <a className="inline-block text-sm" href="https://support.google.com/android/answer/9654714?hl=ar">إعدادات الشبكة في دليل أندرويد</a>
      </section>

      <section id="router-dns" className="scroll-mt-20 space-y-4">
        <h2>كيف أغيّر DNS على الراوتر أو الآيفون؟</h2>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-2">
            <h3>الراوتر المنزلي</h3>
            <p>
              افتح لوحة إدارة الراوتر وابحث عن خانات DNS في إعدادات الإنترنت أو DHCP حسب الطراز.
              صوّر الإعدادات القديمة. ضع عنوانَي IPv4 من صفّ الخدمة نفسها في خانتَي الأساسي والثانوي،
              واحفظ التغييرات ثم أعد توصيل الهاتف بالشبكة. إذا اختبرت خدمة تصفية، فإن خلطها بخادم عادي قد يجعل الحجب غير متّسق.
            </p>
            <p>
              الأجهزة التي تستخدم إعداد DNS خاصًا بها قد تتجاوز اختيار الراوتر.
              إذا كانت الخانات مقفلة، جرّب الإعداد على جهاز واحد أو راجع <a href="https://developers.google.com/speed/public-dns/docs/using?hl=ar">إرشادات إعداد DNS</a>.
            </p>
          </div>
          <div className="space-y-2">
            <h3>الآيفون على شبكة Wi-Fi</h3>
            <p>
              افتح «الإعدادات» ثم Wi-Fi، واضغط رمز المعلومات بجوار الشبكة المتصلة.
              اختر «تكوين DNS» ثم «يدوي». احتفظ بنسخة من العناوين الأصلية،
              واستبدلها بعنوانَي الخادم المطلوب ثم احفظ. للرجوع إلى إعدادات الشبكة اختر «تلقائي».
            </p>
            <p>
              ينطبق <a href="https://developers.cloudflare.com/1.1.1.1/setup/ios/">الإعداد اليدوي على الآيفون</a> على شبكة الواي فاي الحالية وحدها.
              إذا انتقلت إلى بيانات الهاتف فلن تنطبق عليها هذه العناوين.
            </p>
          </div>
        </div>
      </section>

      <section id="gaming-dns" className="scroll-mt-20 space-y-4">
        <h2>كيف تختار أفضل DNS للألعاب؟</h2>
        <p>
          إذا كنت تبحث عن DNS لتقليل البنج في ببجي أو فري فاير، حدّد متى يظهر التأخير.
          إذا طال انتظار تسجيل الدخول، فقد يفيد تسريع البحث عن عنوان خادم اللعبة.
          أما ارتفاع البنج أثناء المباراة فيتأثر بالمسافة إلى خادم اللعب وازدحام الشبكة وجودة الاتصال.
          نتيجة DNS قدرها 15 مللي ثانية لا تعني أن البنج داخل اللعبة سيكون 15 مللي ثانية.
        </p>
        <p>
          للمقارنة، ثبّت منطقة اللعب والشبكة، وسجّل وقت الدخول والبنج داخل أكثر من مباراة قبل التغيير وبعده.
          إذا تحسّن وقت الدخول وحده، فقد استفدت في مرحلة الاتصال الأولى. عند استمرار التقطيع، جرّب الاقتراب من الراوتر
          وإيقاف التنزيلات في الخلفية ومقارنة الأداء ببيانات الهاتف قبل تجربة خادم DNS آخر.
        </p>
        <a href="#dns-test" className="inline-flex items-center gap-2 font-medium">
          <ArrowUp aria-hidden className="size-4" /> العودة إلى اختبار سرعة DNS
        </a>
      </section>
    </article>
  );
}
