import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, Keyboard, Linking, Platform, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from './src/components/Button';
import { HorseArt } from './src/components/HorseArt';
import { HourBars } from './src/components/HourBars';
import { RugBands } from './src/components/RugBands';
import { SettingsSheet } from './src/components/SettingsSheet';
import { Txt } from './src/components/Txt';
import { LocationRefused, currentPlace } from './src/location';
import { DEFAULTS, average, deg, hh, makeRugs, nightHours, pickRug } from './src/rug';
import type { Forecast, Settings } from './src/rug';
import { loadPlace, loadSettings, savePlace, saveSettings } from './src/storage';
import { colours } from './src/theme';
import { BusyError, weather } from './src/weather';
import type { Place } from './src/weather';

const NO_FORECAST = "Couldn't get the forecast. Check your connection and try again.";

function Main() {
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  // The phone owns the text while typing; sending it back through state can drop letters.
  const query = useRef('');
  const [filled, setFilled] = useState({ text: '', key: 0 });
  const [note, setNote] = useState('');
  const [found, setFound] = useState<Place[]>([]);
  const [place, setPlace] = useState<Place | null>(null);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const request = useRef(0); // ignores answers that arrive after a newer request
  const settingsLoaded = useRef(false);

  const rugs = useMemo(() => makeRugs(settings.limits), [settings.limits]);
  const night = useMemo(() => {
    if (!forecast) return null;
    try {
      const list = nightHours(forecast, settings.night), avg = average(list);
      return { list, avg, low: Math.min(...list.map(h => h.temp)), rug: pickRug(avg, rugs) };
    } catch {
      return null;
    }
  }, [forecast, settings.night, rugs]);

  const incomplete = !!forecast && !night;
  const message = note || (incomplete ? NO_FORECAST : '');
  const title = night ? night.rug.name : place ? place.name : 'Horse rug tonight';
  const why = night && place
    ? `${place.name} averages ${deg(night.avg)}°C tonight. The coldest hour is ${deg(night.low)}°C.`
    : place ? place.area : 'Choose a location to see which rug to use.';

  function fillSearch(text: string) {
    query.current = text;
    setFilled(f => ({ text, key: f.key + 1 }));
  }

  function begin(text: string) {
    setNote(text); setFound([]); setFailed(false); setRefreshing(false);
    return ++request.current;
  }

  async function load(p: Place, refresh = false) {
    const id = begin(refresh ? '' : 'Getting the forecast…');
    setPlace(p);
    if (refresh) setRefreshing(true);
    else { setForecast(null); fillSearch(p.name); }
    try {
      const f = await weather.forecast(p);
      if (id !== request.current) return;
      setForecast(f); setNote('');
    } catch (e) {
      if (id !== request.current) return;
      setForecast(null); setFailed(true);
      setNote(e instanceof BusyError ? 'The weather service has reached its limit for now. Try again later.' : NO_FORECAST);
    }
    setRefreshing(false);
  }

  function choose(p: Place) {
    Keyboard.dismiss();
    savePlace(p);
    load(p);
  }

  async function search() {
    const text = query.current.trim();
    const id = begin(text ? 'Searching…' : '');
    if (!text) return;
    Keyboard.dismiss();
    try {
      const results = await weather.search(text);
      if (id !== request.current) return;
      setNote(results.length ? 'Pick the right place:' : 'No match. Try a nearby town.');
      setFound(results);
    } catch {
      if (id === request.current) setNote("Couldn't search. Check your connection and try again.");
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

  useEffect(() => {
    loadSettings().then(s => { settingsLoaded.current = true; setSettings(s); });
    loadPlace().then(p => { if (p && request.current === 0) load(p); });
  }, []);

  useEffect(() => {
    if (settingsLoaded.current) saveSettings(settings);
  }, [settings]);

  // Refresh on returning to the app, unless a search or its results are on screen.
  const refresh = useRef(() => {});
  refresh.current = () => { if (place && !found.length && (!note || failed)) load(place, true); };
  useEffect(() => {
    let away = false;
    const sub = AppState.addEventListener('change', state => {
      if (state === 'background') away = true;
      else if (state === 'active' && away) { away = false; refresh.current(); }
    });
    return () => sub.remove();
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
          progressViewOffset={insets.top} onRefresh={() => { if (place) load(place, true); }} />}
      >
        <View style={styles.overscroll} />
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <View style={[styles.column, sides]}>
            <View style={styles.top}>
              <Txt style={styles.question}>Where is your horse?</Txt>
              <Button quiet title="Settings" onPress={() => setSettingsOpen(true)} />
            </View>
            <View style={styles.form}>
              <TextInput key={filled.key} style={styles.input} defaultValue={filled.text}
                onChangeText={text => { query.current = text; }} onSubmitEditing={search}
                accessibilityLabel="Where is your horse?" placeholder="Town or village" placeholderTextColor="#5d7370"
                returnKeyType="search" autoCorrect={false} autoComplete="off" clearButtonMode="while-editing" selectTextOnFocus />
              <Button title="Search" onPress={search} />
            </View>
            <Button quiet title="Use my current location" onPress={locate} style={styles.locate} />
            <Txt style={styles.note} accessibilityLiveRegion="polite">{message}</Txt>
            {(failed || incomplete) && place && <Button title="Try again" onPress={() => load(place)} style={styles.retry} />}
            {found.map((p, i) => (
              <Button key={i} quiet title={p.area ? `${p.name}, ${p.area}` : p.name} onPress={() => choose(p)} style={styles.place} />
            ))}
            <View accessibilityLiveRegion="polite">
              <Txt style={styles.pick} accessibilityRole="header">{title}</Txt>
              <Txt style={styles.why}>{why}</Txt>
            </View>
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
            {"). The average doesn't allow for rain, wind, clipping or shelter."}
          </Txt>
        </View>
      </ScrollView>
      <SettingsSheet visible={settingsOpen} settings={settings} onChange={setSettings} onClose={() => setSettingsOpen(false)} />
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
  question: { flexShrink: 1 },
  form: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, minHeight: 48, borderRadius: 10, paddingHorizontal: 14, fontSize: 17, backgroundColor: colours.ink, color: colours.night },
  locate: { marginTop: 8 },
  note: { marginTop: 10, minHeight: 25, lineHeight: 25, color: colours.straw },
  retry: { marginTop: 6, alignSelf: 'flex-start' },
  place: { marginTop: 6, alignItems: 'flex-start' },
  pick: { fontSize: 36, lineHeight: 40, fontWeight: '700', marginVertical: 6 },
  why: { color: colours.soft, lineHeight: 25 },
  main: { paddingTop: 22 },
  heading: { fontSize: 20, fontWeight: '700', marginBottom: 10 },
  footer: { fontSize: 14, lineHeight: 21, color: colours.soft },
  link: { fontSize: 14, color: colours.soft, textDecorationLine: 'underline' },
});
