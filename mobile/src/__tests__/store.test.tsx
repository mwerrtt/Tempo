import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { FinanceProvider, ResourceCache, useResource } from '../data/store';

const client = {} as never;

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('ResourceCache', () => {
  it('yalnızca en son isteğin yanıtını yazar (bayat yanıt koruması)', async () => {
    const cache = new ResourceCache(client, 'me');
    const slow = deferred<string>();
    const fast = deferred<string>();
    const queue = [slow.promise, fast.promise];
    const fetcher = () => queue.shift()!;
    cache.subscribe('k', fetcher, () => {});
    const second = cache.load('k');
    fast.resolve('yeni');
    await second;
    slow.resolve('eski');
    await Promise.resolve();
    expect(cache.read('k', fetcher).data).toBe('yeni');
  });

  it('atıldıktan sonra gelen yanıtı yazmaz (kullanıcı değişimi)', async () => {
    const cache = new ResourceCache(client, 'me');
    const pending = deferred<string>();
    const listener = jest.fn();
    cache.subscribe('k', () => pending.promise, listener);
    const calls = listener.mock.calls.length;
    cache.dispose();
    pending.resolve('başkasının verisi');
    await pending.promise;
    expect(listener).toHaveBeenCalledTimes(calls);
  });

  it('hata önceki veriyi korur; veri yoksa hata durumu verir', async () => {
    const cache = new ResourceCache(client, 'me');
    let fail = false;
    const fetcher = async () => {
      if (fail) throw new Error('ağ');
      return 1;
    };
    cache.subscribe('k', fetcher, () => {});
    await cache.load('k');
    fail = true;
    await cache.load('k');
    expect(cache.read('k', fetcher)).toMatchObject({ status: 'ready', data: 1, refreshing: false });
    expect(cache.read('k', fetcher).error).toBeInstanceOf(Error);

    const empty = new ResourceCache(client, 'me');
    empty.subscribe('e', async () => Promise.reject(new Error('ağ')), () => {});
    await empty.load('e');
    expect(empty.read('e', async () => 0).status).toBe('error');
  });

  it('önekle geçersiz kılar; yalnızca izlenenleri yeniden okur', async () => {
    const cache = new ResourceCache(client, 'me');
    const counts: Record<string, number> = {};
    const make = (key: string) => async () => {
      counts[key] = (counts[key] ?? 0) + 1;
      return key;
    };
    const unwatch = cache.subscribe('history:{"a":1}', make('h'), () => {});
    cache.subscribe('wallets', make('w'), () => {});
    cache.subscribe('historyx', make('x'), () => {});
    await Promise.resolve();
    unwatch();
    await cache.invalidate(['history', 'wallets']);
    expect(counts).toEqual({ h: 1, w: 2, x: 1 });
  });
});

function Probe({ id }: { id: string }) {
  const r = useResource(`who`, async () => `veri-${id}`);
  return <Text testID="probe">{r.status === 'ready' ? r.data : r.status}</Text>;
}

describe('FinanceProvider', () => {
  it('kullanıcı değişince önbellek yenilenir, eski kullanıcının verisi görünmez', async () => {
    const view = await render(
      <FinanceProvider key="me" client={client} userId="me">
        <Probe id="me" />
      </FinanceProvider>,
    );
    expect(await screen.findByText('veri-me')).toBeTruthy();
    await view.rerender(
      <FinanceProvider key="m2" client={client} userId="m2">
        <Probe id="m2" />
      </FinanceProvider>,
    );
    expect(screen.queryByText('veri-me')).toBeNull();
    expect(await screen.findByText('veri-m2')).toBeTruthy();
    await act(async () => {});
  });
});
