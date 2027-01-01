import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Image, Modal, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { DEFAULTS, END_RANGE, LIMIT_RANGE, NAME_LENGTH, START_RANGE, hh } from '../rug';
import type { Limits, Settings } from '../rug';
import { choosePhoto, deletePhoto, photoUri } from '../photo';
import { reminderAllowed, turnOffReminder, turnOnReminder } from '../reminder';
import { colours } from '../theme';
import type { Place } from '../weather';
import { Button } from './Button';
import { Txt } from './Txt';

type StepProps = { label: string; value: string; down: () => void; up: () => void; canDown?: boolean; canUp?: boolean };

function Stepper({ label, value, down, up, canDown = true, canUp = true }: StepProps) {
  return (
    <View style={styles.row}>
      <Txt style={styles.label}>{label}</Txt>
      <View style={styles.stepper}>
        <Button quiet title="−" label={`${label}: decrease from ${value}`} onPress={down} disabled={!canDown} />
        <Txt style={styles.value}>{value}</Txt>
        <Button quiet title="+" label={`${label}: increase from ${value}`} onPress={up} disabled={!canUp} />
      </View>
    </View>
  );
}

type Props = { place: Place | null; onChangePlace: () => void; visible: boolean; settings: Settings; onChange: (update: (s: Settings) => Settings) => void; onClose: () => void };

export function SettingsSheet({ place, onChangePlace, visible, settings, onChange, onClose }: Props) {
  const { limits, night, reminder, horseName, horsePhoto } = settings;
  const [problem, setProblem] = useState('');
  const [photoProblem, setPhotoProblem] = useState('');
  const queue = useRef<Promise<unknown>>(Promise.resolve()); // keeps quick taps in order

  const report = (text: string) => { setProblem(text); AccessibilityInfo.announceForAccessibility(text); };

  useEffect(() => {
    if (!visible) return;
    setProblem(''); setPhotoProblem('');
    if (!settings.reminder.on) return;
    reminderAllowed().then(ok => {
      if (!ok) report('Notifications are turned off for this app, so the reminder won’t appear. Turn them on in your phone’s settings.');
    }).catch(() => {});
  }, [visible]);

  const setLimit = (key: keyof Limits, by: number) =>
    onChange(s => ({ ...s, limits: { ...s.limits, [key]: s.limits[key] + by } }));
  const setNight = (key: 'start' | 'end', by: number) =>
    onChange(s => ({ ...s, night: { ...s.night, [key]: s.night[key] + by } }));

  function setReminder(next: Settings['reminder']) {
    setProblem('');
    onChange(s => ({ ...s, reminder: next }));
    if (!next.on && !reminder.on) return;
    queue.current = queue.current.then(async () => {
      try {
        if (!next.on) return await turnOffReminder();
        if (await turnOnReminder(next.hour, next.minute)) return;
        report('Notifications are turned off for this app. Turn them on in your phone’s settings, then try again.');
      } catch {
        report('Couldn’t change the reminder. Try again.');
      }
      onChange(s => ({ ...s, reminder: { ...s.reminder, on: false } }));
    });
  }
  function setPhoto(next: string | null) {
    if (horsePhoto) deletePhoto(horsePhoto);
    onChange(s => ({ ...s, horsePhoto: next }));
  }
  async function pickPhoto() {
    setPhotoProblem('');
    try {
      const next = await choosePhoto();
      if (next) setPhoto(next);
    } catch {
      setPhotoProblem('Couldn’t use that photo. Try another one.');
    }
  }
  function moveReminder(by: number) {
    const m = (reminder.hour * 60 + reminder.minute + by + 1440) % 1440;
    setReminder({ ...reminder, hour: Math.floor(m / 60), minute: m % 60 });
  }

  const degrees = (n: number) => `${n}°C`.replace('-', '−');
  const time = `${String(reminder.hour).padStart(2, '0')}:${String(reminder.minute).padStart(2, '0')}`;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.sheet}>
          <View style={styles.top}>
            <Txt style={styles.title} accessibilityRole="header">Settings</Txt>
            <Button title="Done" onPress={onClose} />
          </View>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Txt style={styles.heading} accessibilityRole="header">Location</Txt>
            <View style={styles.row}>
              <Txt style={styles.label}>{place ? place.address ?? [place.name, place.area].filter(Boolean).join(', ') : 'Not chosen yet'}</Txt>
              <Button quiet title={place ? 'Change location' : 'Choose location'} onPress={onChangePlace} />
            </View>

            <Txt style={styles.heading} accessibilityRole="header">Horse name</Txt>
            <TextInput style={styles.input} defaultValue={horseName} onChangeText={text => onChange(s => ({ ...s, horseName: text }))}
              accessibilityLabel="Horse name" placeholder="Optional" placeholderTextColor="#5d7370" maxLength={NAME_LENGTH}
              autoCapitalize="words" autoCorrect={false} autoComplete="off" returnKeyType="done" />

            <Txt style={styles.heading} accessibilityRole="header">Upload photo</Txt>
            <View style={styles.photoRow}>
              {horsePhoto && <Image source={{ uri: photoUri(horsePhoto) }} style={styles.photo} accessibilityLabel="Your horse’s photo" />}
              <Button quiet title={horsePhoto ? 'Change photo' : 'Choose photo'} onPress={pickPhoto} />
              {horsePhoto && <Button quiet title="Remove" label="Remove photo" onPress={() => setPhoto(null)} />}
            </View>
            {!!photoProblem && <Txt style={styles.problem} accessibilityLiveRegion="polite">{photoProblem}</Txt>}
            <Txt style={styles.hint}>The name and photo stay on this phone.</Txt>

            <Txt style={styles.heading} accessibilityRole="header">Rug limits</Txt>
            <Txt style={styles.hint}>The average temperature each option starts from. Mid weight and heavy weight share a limit, so changing one moves the other.</Txt>
            <Stepper label="No rug from" value={degrees(limits.none)} down={() => setLimit('none', -1)} up={() => setLimit('none', 1)}
              canDown={limits.none - 1 > limits.fleece} canUp={limits.none < LIMIT_RANGE.max} />
            <Stepper label="Fleece from" value={degrees(limits.fleece)} down={() => setLimit('fleece', -1)} up={() => setLimit('fleece', 1)}
              canDown={limits.fleece - 1 > limits.light} canUp={limits.fleece + 1 < limits.none} />
            <Stepper label="Light weight from" value={degrees(limits.light)} down={() => setLimit('light', -1)} up={() => setLimit('light', 1)}
              canDown={limits.light - 1 > limits.mid} canUp={limits.light + 1 < limits.fleece} />
            <Stepper label="Mid weight from" value={degrees(limits.mid)} down={() => setLimit('mid', -1)} up={() => setLimit('mid', 1)}
              canDown={limits.mid > LIMIT_RANGE.min} canUp={limits.mid + 1 < limits.light} />
            <Stepper label="Heavy weight below" value={degrees(limits.mid)} down={() => setLimit('mid', -1)} up={() => setLimit('mid', 1)}
              canDown={limits.mid > LIMIT_RANGE.min} canUp={limits.mid + 1 < limits.light} />

            <Txt style={styles.heading} accessibilityRole="header">Night</Txt>
            <Stepper label="Starts" value={hh(night.start)} down={() => setNight('start', -1)} up={() => setNight('start', 1)}
              canDown={night.start > START_RANGE.min} canUp={night.start < START_RANGE.max} />
            <Stepper label="Ends" value={hh(night.end)} down={() => setNight('end', -1)} up={() => setNight('end', 1)}
              canDown={night.end > END_RANGE.min} canUp={night.end < END_RANGE.max} />
            <Button quiet title="Reset limits and night" style={styles.reset}
              onPress={() => onChange(s => ({ ...s, limits: DEFAULTS.limits, night: DEFAULTS.night }))} />

            <Txt style={styles.heading} accessibilityRole="header">Evening reminder</Txt>
            <View style={styles.row}>
              <Txt style={styles.label}>Remind me every day</Txt>
              <Switch accessibilityLabel="Remind me every day" value={reminder.on} onValueChange={on => setReminder({ ...reminder, on })}
                trackColor={{ true: colours.straw, false: colours.panel }} thumbColor={colours.ink} ios_backgroundColor={colours.panel} />
            </View>
            <Stepper label="Time" value={time} down={() => moveReminder(-15)} up={() => moveReminder(15)} />
            {!!problem && <Txt style={styles.problem}>{problem}</Txt>}
            <Txt style={styles.hint}>The reminder asks you to check the app. It doesn’t say which rug to use.</Txt>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colours.field },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, backgroundColor: colours.night },
  title: { fontSize: 24, fontWeight: '700' },
  content: { padding: 16, paddingBottom: 40, width: '100%', maxWidth: 672, alignSelf: 'center' },
  heading: { fontSize: 20, fontWeight: '700', marginTop: 16, marginBottom: 6 },
  hint: { fontSize: 15, lineHeight: 22, color: colours.soft, marginBottom: 6 },
  input: { minHeight: 48, borderRadius: 10, paddingHorizontal: 14, fontSize: 17, backgroundColor: colours.ink, color: colours.night },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 8 },
  photo: { width: 72, height: 72, borderRadius: 36, backgroundColor: colours.panel },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 60 },
  label: { flexShrink: 1 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  value: { minWidth: 64, textAlign: 'center', fontWeight: '700', fontVariant: ['tabular-nums'] },
  reset: { marginTop: 10 },
  problem: { color: colours.straw, marginVertical: 8, lineHeight: 25 },
});
