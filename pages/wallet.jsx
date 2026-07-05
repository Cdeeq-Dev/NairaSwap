import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Plus, RefreshCw } from 'lucide-react';
import AccountNumber from '@/components/wallet/AccountNumber';
import { base44 } from '@/api/base44Client';
import { SUPPORTED_CURRENCIES, WALLET_CURRENCIES, CURRENCIES, formatAmount } from '@/lib/currencies';
import { fetchExchangeRates, convertAmount } from '@/lib/exchangeRates';
import FundWalletModal from '@/components/wallet/FundWalletModal';
import WalletCard from '@/components/wallet/WalletCard';

export default function Wallets() {
  const [user, setUser] = useState(null);
  const [fundingWallet, setFundingWallet] = useState(null);
  const [rates, setRates] = useState({});
  const [ratesLoading, setRatesLoading] = useState(true);
  const queryClient = useQueryClient();

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
    fetchExchangeRates().then(r => { setRates(r); setRatesLoading(false); });
  }, []);

  // Real-time: re-fetch wallets when any wallet balance changes in DB
  useEffect(() => {
    if (!user) return;
    const unsub = base44.entities.Wallet.subscribe(() => {
      queryClient.invalidateQueries({ queryKey: ['wallets-page', user.email] });
    });
    return unsub;
  }, [user, queryClient]);

  const homeCurrency = user?.home_currency || 'NGN';

  const { data: accountNumberRecord } = useQuery({
    queryKey: ['account-number-wallets', user?.email],
    enabled: !!user,
    queryFn: async () => {
      const records = await base44.entities.AccountNumbers.filter({ user_email: user.email });
      return records[0] || null;
    },
  });

  const { data: wallets = [], refetch } = useQuery({
    queryKey: ['wallets-page', user?.email],
    enabled: !!user,
    queryFn: async () => {
      let existing = await base44.entities.Wallet.filter({ user_email: user.email });
      const existingCodes = existing.map(w => w.currency);
      const missing = SUPPORTED_CURRENCIES.filter(c => !existingCodes.includes(c));
      if (missing.length) {
        await Promise.all(missing.map(c =>
          base44.entities.Wallet.create({ user_email: user.email, currency: c, balance: 0 })
        ));
        existing = await base44.entities.Wallet.filter({ user_email: user.email });
      }
      return SUPPORTED_CURRENCIES.map(code => existing.find(w => w.currency === code)).filter(Boolean);
    }
  });

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-space font-bold">My Wallets</h1>
          <p className="text-sm text-muted-foreground">Manage your currency balances</p>
        </div>
        <button
          onClick={() => { setRatesLoading(true); fetchExchangeRates().then(r => { setRates(r); setRatesLoading(false); }); }}
          className="p-2 glass rounded-xl border border-border/50 hover:border-primary/40 transition-colors"
        >
          <RefreshCw size={16} className={ratesLoading ? 'animate-spin text-primary' : 'text-muted-foreground'} />
        </button>
      </div>

      {accountNumberRecord && <div className="mb-5"><AccountNumber accountNumber={accountNumberRecord.account_number} /></div>}

      {/* Wallet Cards Grid — 1 col mobile, 2 col tablet+ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {wallets.filter(w => WALLET_CURRENCIES.includes(w.currency)).map((wallet, i) => (
          <WalletCard
            key={wallet.id}
            wallet={wallet}
            homeRate={Object.keys(rates).length ? convertAmount(1, wallet.currency, homeCurrency, rates) : null}
            homeCurrency={homeCurrency}
            index={i}
            onClick={() => setFundingWallet(wallet)}
          />
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="mt-4 glass rounded-xl p-4 border border-dashed border-border/50 flex items-center gap-3"
      >
        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
          <Plus size={14} className="text-primary" />
        </div>
        <p className="text-sm text-muted-foreground">Tap any wallet card to add funds</p>
      </motion.div>

      {fundingWallet && (
        <FundWalletModal wallet={fundingWallet} onClose={() => setFundingWallet(null)} onSuccess={refetch} />
      )}
    </div>
  );
}