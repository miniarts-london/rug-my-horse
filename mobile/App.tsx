import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, AppState, Image, Keyboard, Linking, Platform, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from './src/components/Button';
import { GearIcon } from './src/components/GearIcon';
import { HorseArt } from './src/components/HorseArt';
import { HourBars } from './src/components/HourBars';
import { RugBands } from './src/components/RugBands';
import { SettingsSheet } from './src/components/SettingsSheet';
import { Txt } from './src/components/Txt';
import { Warnings } from './src/components/Warnings';
import { LocationRefused, currentPlace, findAddress } from './src/location';
import { directionsUrl } from './src/maps';
import { photoUri } from './src/photo';
import { DEFAULTS, average, coldHours, coldReason, deg, hh, localNow, makeRugs, nightHours, pickRug, savedLabel } from './src/rug';
import type { Forecast, Settings } from './src/rug';
import { loadForecast, loadPlace, loadSettings, saveForecast, savePlace, saveSettings } from './src/storage';
import { colours } from './src/theme';
import { WARNINGS_PAGE } from './src/warnings';
import { BusyError, weather } from './src/weather';
import type { Place } from './src/weather';

const NO_FORECAST = "Couldn't get the forecast. Check your connection and try again.";
const OUT_OF_DATE = 'The saved forecast is out of date. Connect to the internet to get a new one.';
const HOUR = 36e5;

const placeLabel = (p: Place) => {
  const town = p.area ? `${p.name}, ${p.area}` : p.name;
  return p.address && p.address !== p.name ? `${p.address} (near ${town})` : town;
};

// A number or comma means an address or postcode. Towns are still tried if that finds nothing.
async function findPlaces(text: string): Promise<Place[]> {
  let refused: unknown;
  if (/[\d,]/.test(text)) {
    try {
      const found = await findAddress(text);
      if (found.length) return found;
    } catch (e) {
      if (e instanceof LocationRefused) refused = e;
    }
  }
  const towns = await weather.search(text);
  if (!towns.length && refused) throw refused;
  return towns;
}

function Main() {
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  // The phone owns the text while typing; sending it back through state can drop letters.
  const query = useRef('');
  const [loaded, setLoaded] = useState(false); // saved place read, so the search doesn't flash up first
  const [changing, setChanging] = useState(false); // choosing a different place, from Settings
  const [note, setNote] = useState('');
  const [found, setFound] = useState<Place[]>([]);
  const [place, setPlace] = useState<Place | null>(null);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [now, setNow] = useState(Date.now); // moves on, so a saved forecast shows the right night
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const request = useRef(0); // ignores answers that arrive after a newer request
  const settingsLoaded = useRef(false);

  const rugs = useMemo(() => makeRugs(settings.limits), [settings.limits]);
  const night = useMemo(() => {
    if (!forecast) return null;
    try {
      const list = nightHours({ now: localNow(forecast.offset, now), hours: forecast.hours }, settings.night), avg = average(list), cold = coldHours(list);
      return { list, avg, low: Math.min(...list.map(h => h.temp)), rug: pickRug(avg, rugs, cold), reason: coldReason(avg, rugs, cold) };
    } catch {
      return null;
    }
  }, [forecast, now, settings.night, rugs]);

  const incomplete = !!forecast && !night;
  const message = incomplete && (failed || !note) ? OUT_OF_DATE
    : failed && night ? `Couldn't update. Showing the forecast saved ${savedLabel(forecast!.savedAt)}.`
    : note;
  const searching = loaded && (!place || changing);
  const horseName = settings.horseName.trim();
  const title = night ? night.rug.name : place ? place.name : 'Horse rug tonight';
  const why = night && place
    ? `${place.name} averages ${deg(night.avg)}°C tonight. The coldest hour is ${deg(night.low)}°C.${night.reason}`
    : place ? place.area : 'Choose a location to see which rug to use.';

  function changePlace() {
    setSettingsOpen(false);
    begin('');
    query.current = '';
    setChanging(!!place);
  }
  function cancelChange() {
    Keyboard.dismiss();
    setChanging(false);
    begin('');
    if (place) load(place, forecast ? 'quiet' : 'new');
  }

  function begin(text: string) {
    setNote(text); setFound([]); setFailed(false); setRefreshing(false);
    return ++request.current;
  }

  // 'new' clears the screen first. 'pull' and 'quiet' keep the current forecast until a newer one arrives.
  async function load(p: Place, how: 'new' | 'pull' | 'quiet' = 'new') {
    const id = how === 'quiet' ? ++request.current : begin(how === 'new' ? 'Getting the forecast…' : '');
    setPlace(p);
    if (how === 'pull') setRefreshing(true);
    if (how === 'new') setForecast(null);
    try {
      const f = await weather.forecast(p);
      if (id !== request.current) return;
      setForecast(f); setNow(Date.now()); setNote(''); setFailed(false);
      saveForecast(p, f);
    } catch (e) {
      if (id !== request.current) return;
      setFailed(true);
      setNote(e instanceof BusyError ? 'The weather service has reached its limit for now. Try again later.' : NO_FORECAST);
    }
    setRefreshing(false);
  }

  function choose(p: Place) {
    Keyboard.dismiss();
    setChanging(false);
    savePlace(p);
    load(p);
  }

  async function search() {
    const text = query.current.trim();
    const id = begin(text ? 'Searching…' : '');
    if (!text) return;
    Keyboard.dismiss();
    try {
      const results = await findPlaces(text);
      if (id !== request.current) return;
      setNote(results.length ? 'Pick the right place:' : 'No match. Try a nearby town, or a full address with its postcode.');
      setFound(results);
    } catch (e) {
      if (id !== request.current) return;
      setNote(e instanceof LocationRefused
        ? 'Android needs the location permission to look up an address. Allow it in your phone’s settings, or search for a town.'
        : "Couldn't search. Check your connection and try again.");
    }
  }

  async function locate() {
    Keyboard.dismiss();
    const id = begin('Finding your location…');
    try {
      const p = await currentPlace();
      if (id === request.current) choose(p);
    } catch (e) {
      if (id !== request.current) return;
      setNote(e instanceof LocationRefused
        ? 'Location is turned off for this app. Search for a town instead, or allow it in your phone’s settings.'
        : "Couldn't find your location. Search for a town instead.");
    }
  }

  function navigate(p: Place) {
    Linking.openURL(directionsUrl(p)).catch(() => Alert.alert("Couldn't open Google Maps"));
  }

  useEffect(() => {
    loadSettings().then(s => { settingsLoaded.current = true; setSettings(s); });
    loadPlace().then(async p => {
      const saved = p && await loadForecast(p);
      setLoaded(true);
      if (!p) return;
      if (saved) setForecast(saved);
      load(p, saved ? 'quiet' : 'new');
    });
  }, []);

  useEffect(() => {
    if (settingsLoaded.current) saveSettings(settings);
  }, [settings]);

  // Refresh on returning to the app, and while it is open: every 30 seconds until a failed download
  // succeeds, otherwise hourly. Never while a search or its results are on screen.
  const refresh = useRef((_force: boolean) => {});
  refresh.current = force => {
    setNow(Date.now());
    const due = force || failed || (!!forecast && Date.now() - forecast.savedAt > HOUR);
    if (due && place && !changing && !found.length && (!note || failed)) load(place, 'quiet');
  };
  useEffect(() => {
    let away = false;
    const sub = AppState.addEventListener('change', state => {
      if (state === 'background') away = true;
      else if (state === 'active' && away) { away = false; refresh.current(true); }
    });
    const timer = setInterval(() => { if (AppState.currentState === 'active') refresh.current(false); }, 30_000);
    return () => { sub.remove(); clearInterval(timer); };
  }, []);

  // Android announces these through accessibilityLiveRegion.
  const spoken = message || (night ? `${title}. ${why}` : '');
  useEffect(() => {
    if (Platform.OS === 'ios' && spoken) AccessibilityInfo.announceForAccessibility(spoken);
  }, [spoken]);

  const sides = { paddingLeft: insets.left + 18, paddingRight: insets.right + 18 };
  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} enabled={!!place} tintColor={colours.straw}
          progressViewOffset={insets.top} onRefresh={() => { if (place) load(place, 'pull'); }} />}
      >
        <View style={styles.overscroll} />
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <View style={[styles.column, sides]}>
            <View style={styles.top}>
              <Txt style={styles.question}>{searching ? `Where is ${horseName || 'your horse'}?` : 'Horse rug tonight'}</Txt>
              <Button quiet title="Settings" icon={<GearIcon />} onPress={() => setSettingsOpen(true)} style={styles.settings} />
            </View>
            {searching && (
              <>
                <View style={styles.form}>
                  <TextInput style={styles.input} onChangeText={text => { query.current = text; }} onSubmitEditing={search}
                    accessibilityLabel="Where is your horse?" placeholder="Town or address" placeholderTextColor="#5d7370"
                    returnKeyType="search" autoCorrect={false} autoComplete="off" clearButtonMode="while-editing" />
                  <Button title="Search" onPress={search} />
                </View>
                <Button quiet title="Use my current location" onPress={locate} style={styles.locate} />
                {changing && <Button quiet title="Cancel" label="Keep the current location" onPress={cancelChange} style={styles.locate} />}
              </>
            )}
            <Txt style={[styles.note, !searching && !message && styles.noNote]} accessibilityLiveRegion="polite">{message}</Txt>
            {(failed || incomplete) && place && <Button title="Try again" onPress={() => load(place, forecast ? 'pull' : 'new')} style={styles.retry} />}
            {found.map((p, i) => (
              <Button key={i} quiet title={placeLabel(p)} onPress={() => choose(p)} style={styles.place} />
            ))}
            <View accessibilityLiveRegion="polite">
              <View style={styles.result}>
                {settings.horsePhoto && <Image source={{ uri: photoUri(settings.horsePhoto) }} style={styles.photo}
                  accessibilityLabel={`Photo of ${horseName || 'your horse'}`} />}
                <View style={styles.resultText}>
                  {!!horseName && <Txt style={styles.name}>{horseName}</Txt>}
                  <Txt style={styles.pick} accessibilityRole="header">{title}</Txt>
                </View>
              </View>
              <View style={styles.whyRow}>
                <Txt style={styles.why}>{why}</Txt>
                {place && <Button quiet title={`Let’s go to see ${horseName || 'your horse'}`} label={`Let’s go to see him! Directions to ${place.address ?? place.name} in Google Maps`} onPress={() => navigate(place)} />}
              </View>
            </View>
            {place && <Warnings place={place} updated={forecast?.savedAt} />}
          </View>
          <HorseArt rug={night?.rug} />
        </View>
        <View style={[styles.column, styles.main, sides]}>
          {night && (
            <>
              <Txt style={styles.heading} accessibilityRole="header">
                Hour by hour, {hh(settings.night.start)} to {hh(settings.night.end)}
              </Txt>
              <HourBars list={night.list} />
            </>
          )}
          <Txt style={styles.heading} accessibilityRole="header">Rug for the average temperature</Txt>
          <RugBands rugs={rugs} picked={night?.rug} />
          <Txt style={styles.footer}>
            Weather by <Txt style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL('https://open-meteo.com/')}>Open-Meteo</Txt>
            {' ('}<Txt style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL('https://creativecommons.org/licenses/by/4.0/')}>CC BY 4.0</Txt>
            {'). Weather warnings by the '}<Txt style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(WARNINGS_PAGE)}>Met Office</Txt>
            {", © Crown copyright. They cover a whole region, so check the areas listed. The rug is always heavy weight if 5 hours or more are 1°C or below. It doesn't allow for rain, wind, clipping or shelter."}
          </Txt>
        </View>
      </ScrollView>
      <SettingsSheet place={place} onChangePlace={changePlace} visible={settingsOpen} settings={settings} onChange={setSettings} onClose={() => setSettingsOpen(false)} />
    </View>
  );
}

export default function App() {
  return <SafeAreaProvider><Main /></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colours.field },
  overscroll: { position: 'absolute', top: -1000, left: 0, right: 0, height: 1000, backgroundColor: colours.night },
  header: { backgroundColor: colours.night, overflow: 'hidden' },
  column: { width: '100%', maxWidth: 676, alignSelf: 'center' },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  settings: { paddingHorizontal: 8 },
  question: { flexShrink: 1 },
  form: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, minHeight: 48, borderRadius: 10, paddingHorizontal: 14, fontSize: 17, backgroundColor: colours.ink, color: colours.night },
  locate: { marginTop: 8 },
  note: { marginTop: 10, minHeight: 25, lineHeight: 25, color: colours.straw },
  noNote: { minHeight: 0, marginTop: 0, lineHeight: 0, height: 0 },
  retry: { marginTop: 6, alignSelf: 'flex-start' },
  place: { marginTop: 6, alignItems: 'flex-start' },
  pick: { fontSize: 36, lineHeight: 40, fontWeight: '700', marginVertical: 6 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  resultText: { flex: 1 },
  name: { color: colours.straw, fontWeight: '700', marginTop: 6 },
  photo: { width: 80, height: 80, borderRadius: 40, marginVertical: 6, backgroundColor: colours.panel },
  whyRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  why: { flexGrow: 1, flexShrink: 1, flexBasis: 220, color: colours.soft, lineHeight: 25 },
  main: { paddingTop: 22 },
  heading: { fontSize: 20, fontWeight: '700', marginBottom: 10 },
  footer: { fontSize: 14, lineHeight: 21, color: colours.soft },
  link: { fontSize: 14, color: colours.soft, textDecorationLine: 'underline' },
});
