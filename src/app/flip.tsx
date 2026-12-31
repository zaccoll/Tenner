import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, Linking, Platform, View } from 'react-native';
import { gbp, money, summary } from '../lib/engine';
import * as Clipboard from 'expo-clipboard';
import { fromLabel, fromListing, oftenFaked, soldLinks, verdict } from '../lib/flip';
import { readText } from '../lib/ocr';
import { pickPhoto } from '../lib/photos';
import { useStore } from '../lib/store';
import { Btn, buzz, Chips, DEEP, Err, Field, H, Note, PINK, Screen, T } from '../ui/kit';
export default function Flip() {
  const { data } = useStore(), cash = summary(data.items).cash, [allowed, ask] = useCameraPermissions(), cam = useRef<CameraView>(null), seen = useRef(false);
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState(''), [sold, setSold] = useState(['', '', '']), [price, setPrice] = useState(''), [costs, setCosts] = useState(''), [online, setOnline] = useState(false), [post, setPost] = useState(''), [copied, setCopied] = useState(false), [shot, setShot] = useState<string>();
  const start = async () => { setErr(null); seen.current = false; if (allowed?.granted || (await ask()).granted) setOpen(true); else setErr('Turn on the camera for Tenner in your iPhone’s Settings.'); };
  const got = (t: string) => { setQ(t); setSold(['', '', '']); setPrice(''); setOpen(false); setOnline(false); setPost(''); setCopied(false); setShot(undefined); buzz(); };
  const snap = async () => {
    setBusy(true); setErr(null);
    try {
      const p = await cam.current?.takePictureAsync({ quality: 0.8 });
      if (!p) return;
      const t = fromLabel(await readText(p.uri));
      if (t) got(t); else setErr('I couldn’t read that. Get closer and hold the label flat.');
    } catch { setErr('Reading labels isn’t working on this phone. Type it in instead.'); setOpen(false); } finally { setBusy(false); }
  };
  const upload = async () => {
    setErr(null);
    try {
      const r = await pickPhoto('library');
      if (!r || 'denied' in r) return;
      setBusy(true);
      setShot(r.uri);
      const words = await readText(r.uri), l = fromListing(words), name = l.price === null ? fromLabel(words) || l.name : l.name;
      got(name); setShot(r.uri);
      if (!name || l.price === null) setErr('I couldn’t read all of it, so fill in the gaps below.'); setOnline(l.price !== null);
      if (l.price !== null) setPrice(String(l.price));
      setPost(l.delivery === null ? '' : String(l.delivery));
    } catch { setErr('I couldn’t read that one, so type in what it says.'); } finally { setBusy(false); }
  };
  const nums = sold.map(money).filter((x): x is number => x !== null), a = money(price), c = money(costs) ?? 0, d = online ? money(post) ?? 0 : 0, ready = nums.length > 0 && !nums.some(Number.isNaN) && a !== null && !Number.isNaN(a) && !Number.isNaN(c) && !Number.isNaN(d);
  const v = ready ? verdict(nums, a!, c, d) : null, ask4 = v?.offer ? (online ? `Hi, would you take ${gbp(v.offer)} for this? I can pay straight away.` : `Would you take ${gbp(v.offer)} for it?`) : '', links = soldLinks(q), go = (u: string) => Linking.openURL(u).catch(() => setErr('That page didn’t open. Check your signal.'));
  const bought = (cost: number) => router.replace({ pathname: '/buy', params: { name: /^\d+$/.test(q.trim()) ? '' : q.trim().slice(0, 60), cost: String(cost) } });
  return (
    <Screen modal title="Flip or skip?" sub="In a shop or online, find out before you pay.">
      {open ? <View style={{ gap: 10 }}>
        <View style={{ height: 300, borderRadius: 14, overflow: 'hidden', backgroundColor: DEEP }}><CameraView ref={cam} style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }} onBarcodeScanned={(b) => { if (seen.current) return; seen.current = true; got(b.data); }} /></View>
        <T dim style={{ textAlign: 'center' }}>Point at a barcode, or fill the screen with the label and tap below.</T>
        <Btn label={busy ? 'Reading it…' : 'Read the label'} disabled={busy} onPress={snap} /><Btn quiet label="Cancel" onPress={() => setOpen(false)} />
      </View> : Platform.OS === 'web' ? null : <View style={{ gap: 10 }}><Btn label="Scan a label or barcode" onPress={start} /><Btn label={busy ? 'Reading it…' : 'Upload someone’s listing'} disabled={busy} onPress={upload} /><T dim style={{ fontSize: 14 }}>Screenshot it on Vinted, eBay, Facebook or anywhere else.</T></View>}
      <Err>{err}</Err>
      {shot ? <View style={{ gap: 8 }}><Image accessibilityLabel="The listing you added" source={{ uri: shot }} resizeMode="contain" style={{ width: '100%', height: 260, borderRadius: 12, backgroundColor: DEEP }} /><T dim>Check these match the listing, and fix anything that’s wrong.</T></View> : null}
      <Field label="What is it?" value={q} onChangeText={setQ} placeholder="Ralph Lauren tracksuit size M" autoCorrect={false} />
      {q.trim() || shot ? <>
        {oftenFaked(q) ? <Note><T bold>This brand gets faked a lot.</T><T>Check the stitching, the label and the zip. If you’re not sure it’s real, leave it.</T></Note> : null}
        <View style={{ gap: 10 }}><H>1. See what it sold for</H><View style={{ flexDirection: 'row', gap: 10 }}><View style={{ flex: 1 }}><Btn quiet label="Sold on eBay" onPress={() => go(links.ebay)} /></View><View style={{ flex: 1 }}><Btn quiet label="On Vinted now" onPress={() => go(links.vinted)} /></View></View><T dim style={{ fontSize: 14 }}>Use eBay for the real sold prices. Vinted only shows what people are asking.</T></View>
        <View style={{ gap: 12 }}><H>2. Type in up to three</H><View style={{ flexDirection: 'row', gap: 10 }}>{sold.map((x, i) => <Field key={i} half label={['Sold, £', 'Another', 'Another'][i]} keyboardType="decimal-pad" value={x} onChangeText={(t) => setSold(sold.map((y, k) => (k === i ? t : y)))} />)}</View></View>
        <View style={{ gap: 12 }}><H>3. What do they want for it?</H><Chips label="Where is it?" list={['In person', 'Online']} value={online ? 'Online' : 'In person'} onChange={(x) => setOnline(x === 'Online')} /><View style={{ flexDirection: 'row', gap: 10 }}><Field half label="Price, £" keyboardType="decimal-pad" value={price} onChangeText={setPrice} />{online ? <Field half label="Delivery to you, £" keyboardType="decimal-pad" placeholder="0" value={post} onChangeText={setPost} /> : null}</View><Field label="Your costs to sell it, £" keyboardType="decimal-pad" placeholder="0" hint="Any postage and fees you’ll pay when you sell it on." value={costs} onChangeText={setCosts} /></View>
        {v ? <View accessibilityLiveRegion="polite" style={{ backgroundColor: PINK, borderRadius: 14, padding: 18, gap: 10 }}>
          <H style={{ fontSize: 42, lineHeight: 46, color: DEEP }}>{v.title}</H><T style={{ color: DEEP, fontSize: 17 }}>{v.why}</T>
          {v.call !== 'skip' && (v.offer ?? a!) + d > cash ? <T bold style={{ color: DEEP }}>{`You’ve only got ${gbp(Math.max(0, cash))} in your pot though.`}</T> : null}
          {v.offer ? <T bold style={{ color: DEEP }}>{`${online ? 'Send' : 'Say'}: “${ask4}”`}</T> : null}
        </View> : null}
        {v?.offer && online ? <Btn quiet label={copied ? 'Copied' : 'Copy that message'} onPress={async () => { await Clipboard.setStringAsync(ask4); buzz(); setCopied(true); }} /> : null}
        {v && v.call !== 'skip' ? <Btn label={v.offer ? `I got it for ${gbp(v.offer)}` : 'I bought it'} onPress={() => bought(Math.round(((v.offer ?? a!) + d) * 100) / 100)} /> : null}
        {v ? <T dim style={{ fontSize: 14 }}>A guide, not a promise. It’s only as good as the prices you type in.</T> : null}
      </> : null}
    </Screen>
  );
}
