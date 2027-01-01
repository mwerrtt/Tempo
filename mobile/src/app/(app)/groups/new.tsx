import type { CurrencyCode } from '@tempo/financial-engine';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useAccount } from '../../../auth/AuthProvider';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { Chip, ChipGroup } from '../../../components/ui/Chip';
import { PickerSheet } from '../../../components/ui/PickerSheet';
import { Row, RowList } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { Section } from '../../../components/ui/Section';
import { TextField } from '../../../components/ui/TextField';
import { createGroup, GROUP_KINDS, type GroupKind } from '../../../data/groups';
import { useAction } from '../../../data/hooks';
import { KEYS, useFinance } from '../../../data/store';
import { t, type MessageKey } from '../../../i18n';
import { useActiveCurrencies } from '../../../preferences/useCurrencies';

const NAME_MAX = 60;

export default function GroupNew() {
  const router = useRouter();
  const { client } = useFinance();
  const { profile } = useAccount();
  const currencies = useActiveCurrencies();
  const action = useAction();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<GroupKind>('trip');
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [display, setDisplay] = useState(profile.displayName ?? '');
  const [picker, setPicker] = useState(false);
  const [errors, setErrors] = useState<{ name?: MessageKey; display?: MessageKey }>({});

  const save = () => {
    const next: typeof errors = {};
    if (!name.trim() || name.trim().length > NAME_MAX) next.name = 'group.nameRequired';
    if (!display.trim() || display.trim().length > NAME_MAX) next.display = 'validation.nameRequired';
    setErrors(next);
    if (next.name || next.display) return;
    let id = '';
    void action
      .run('save', async () => (id = await createGroup(client, name, currency, kind, display.trim())), [KEYS.groups])
      .then((ok) => ok && router.replace(`/groups/${id}`));
  };

  return (
    <Screen withHeader testID="group-new-screen">
      <TextField label={t('group.name')} value={name} onChangeText={setName} maxLength={NAME_MAX} placeholder={t('group.namePlaceholder')} error={errors.name ? t(errors.name) : null} testID="group-form-name" />
      <Section title={t('group.kind')}>
        <ChipGroup label={t('group.kind')}>
          {GROUP_KINDS.map((k) => (
            <Chip key={k} label={t(`group.kind.${k}`)} selected={kind === k} onPress={() => setKind(k)} testID={`group-form-kind-${k}`} />
          ))}
        </ChipGroup>
      </Section>
      <RowList>
        <Row label={t('group.currency')} detail={t('group.currencyNote')} value={currency} onPress={() => setPicker(true)} testID="group-form-currency" />
      </RowList>
      <TextField label={t('group.displayName')} value={display} onChangeText={setDisplay} maxLength={NAME_MAX} hint={t('group.displayNameHint')} error={errors.display ? t(errors.display) : null} testID="group-form-display" />
      {action.error ? <Banner tone="bad" message={t(action.error)} testID="group-form-error" /> : null}
      <Button label={t('groups.create')} onPress={save} loading={action.busy !== null} disabled={action.busy !== null} testID="group-form-save" />
      <PickerSheet
        visible={picker}
        title={t('group.currency')}
        options={(currencies.codes ?? [profile.currency]).map((c) => ({ value: c, label: c }))}
        selected={currency}
        onSelect={setCurrency}
        onClose={() => setPicker(false)}
        searchable
        testID="group-form-currency-sheet"
      />
    </Screen>
  );
}
