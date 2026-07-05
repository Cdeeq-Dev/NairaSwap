import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeftRight, Check, AlertCircle, Zap, Info } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { base44 } from '@/api/base44Client';
import { SUPPORTED_CURRENCIES, CURRENCIES, formatAmount } from '@/lib/currencies';
import { fetchExchangeRates, convertAmount, getExchangeRate } from '@/lib/exchangeRates';

const FEE_RATE = 0.015;

export default function Convert() {
  const [user, setUser] = useState(null);
  const [rates, setRates] = useState({});
  const [ratesLoading, setRatesLoading] = useState(true);
  const [fromCurrency, setFromCurrency] = useState('USD');
  const [toCurrency, setToCurrency] = useState('NGN');
  const [amount, setAmount] = useState('');
  const [converting, setConverting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
    fetchExchangeRates().then(r => { setRates(r); setRatesLoading(false); });
  }, []);

  const { data: wallets = [], refetch } = useQuery({
    queryKey: ['wallets-convert', user?.email],
    enabled: !!user,
    queryFn: () => base44.entities.Wallet.filter({ user_email: user.email }),
  });

  const fromWallet = wallets.find(w => w.currency === fromCurrency);
  const toWallet = wallets.find(w => w.currency === toCurrency);
  const exchangeRate = getExchangeRate(fromCurrency, toCurrency, rates);
  const rawConverted = amount ? convertAmount(parseFloat(amount), fromCurrency, toCurrency, rates) : 0;
  const fee = rawConverted * FEE_RATE;
  const convertedAmount = rawConverted - fee;

  const swap = () => { setFromCurrency(toCurrency); setToCurrency(fromCurrency); setAmount(''); setError(''); };

  const handleConvert = async () => {
    const num = parseFloat(amount);
    if (!num || num <= 0) return;
    setConverting(true);
    setError('');

    // Always fetch fresh wallets and rates at conversion time to avoid stale state
    const [freshWallets, freshRates] = await Promise.all([
      base44.entities.Wallet.filter({ user_email: user.email }),
      fetchExchangeRates(),
    ]);

    const freshFrom = freshWallets.find(w => w.currency === fromCurrency);
    const freshTo   = freshWallets.find(w => w.currency === toCurrency);
    const availBal  = freshFrom?.balance ?? 0;

    if (availBal === 0) { setError(`You have no ${fromCurrency} balance to convert`); setConverting(false); return; }
    if (num > availBal) { setError(`Insufficient ${fromCurrency} balance. You have ${formatAmount(availBal, fromCurrency)}`); setConverting(false); return; }

    const freshRaw       = convertAmount(num, fromCurrency, toCurrency, freshRates);
    const freshFee       = freshRaw * FEE_RATE;
    const freshConverted = freshRaw - freshFee;
    const freshRate      = getExchangeRate(fromCurrency, toCurrency, freshRates);

    // Deduct from source wallet
    await base44.entities.Wallet.update(freshFrom.id, { balance: availBal - num });

    // Add to destination wallet (create if missing)
    if (freshTo) {
      await base44.entities.Wallet.update(freshTo.id, { balance: (freshTo.balance || 0) + freshConverted });
    } else {
      await base44.entities.Wallet.create({ user_email: user.email, currency: toCurrency, balance: freshConverted });
    }

    await base44.entities.Transaction.create({
      user_email: user.email, type: 'convert',
      from_currency: fromCurrency, to_currency: toCurrency,
      from_amount: num, to_amount: freshConverted,
      rate: freshRate, fee: freshFee, status: 'completed',
    });

    await refetch();
    setConverting(false);
    setSuccess(true);
    setAmount('');
    setTimeout(() => setSuccess(false), 3000);
  };

  const CurrencyPicker = ({ value, onChange, label }) => (
    <div>
      <p className="text-xs text-muted-foreground mb-2">{label}</p>
      <div className="glass rounded-xl border border-border/50 overflow-hidden">
        <div className="grid grid-cols-3 gap-1 p-2">
          {SUPPORTED_CURRENCIES.map(code => {
            const curr = CURRENCIES[code];
            const isSelected = value === code;
            return (
              <button
                key={code}
                onClick={() => onChange(code)}
                className={`flex items-center gap-1.5 px-2 py-2 rounded-lg text-xs font-semibold transition-all ${
                  isSelected ? 'bg-primary/20 text-primary border border-primary/40' : 'hover:bg-secondary text-muted-foreground'
                }`}
              >
                <span>{curr.flag}</span>
                <span>{code}</span>
                {isSelected && <Check size={10} />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    /* Full-height scrollable page — button is INSIDE the scroll area */
    <div
      className="max-w-md mx-auto px-4 overflow-y-auto"
      style={{ minHeight: '100%', WebkitOverflowScrolling: 'touch', paddingBottom: '120px' }}
    >
      <div className="py-6 space-y-5">
        <div>
          <h1 className="text-xl font-space font-bold">Convert</h1>
          <p className="text-sm text-muted-foreground">Exchange between any two currencies</p>
        </div>

        {/* Amount Input */}
        <div>
          <p className="text-xs text-muted-foreground mb-2">Amount</p>
          <div className="relative glass rounded-xl border border-border/50">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-lg">
              {CURRENCIES[fromCurrency]?.symbol}
            </span>
            <Input
              type="number"
              value={amount}
              onChange={e => { setAmount(e.target.value); setError(''); }}
              placeholder="0.00"
              className="pl-10 bg-transparent border-0 text-2xl font-space font-bold h-14 focus-visible:ring-0"
            />
          </div>
          {fromWallet ? (
            <div className="flex items-center justify-between mt-1.5">
              <p className="text-xs text-muted-foreground">
                Available: <span className="text-foreground font-medium">{formatAmount(fromWallet.balance, fromCurrency)}</span>
              </p>
              <button onClick={() => setAmount(String(fromWallet.balance))} className="text-xs text-primary hover:underline">Use Max</button>
            </div>
          ) : !user && (
            <p className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1">
              <Info size={11} /> Sign in to convert funds
            </p>
          )}
        </div>

        <CurrencyPicker value={fromCurrency} onChange={(c) => { setFromCurrency(c); setAmount(''); setError(''); }} label="From" />

        <div className="flex justify-center">
          <button onClick={swap} className="w-10 h-10 glass rounded-xl border border-primary/30 flex items-center justify-center hover:bg-primary/10 transition-colors group">
            <ArrowLeftRight size={16} className="text-primary group-hover:rotate-180 transition-transform duration-300" />
          </button>
        </div>

        <CurrencyPicker value={toCurrency} onChange={(c) => { setToCurrency(c); setError(''); }} label="To" />

        {/* Rate Preview */}
        {amount && parseFloat(amount) > 0 && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-xl p-4 border border-primary/20 space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">You'll receive</p>
                <p className="text-xl font-space font-bold text-primary">{formatAmount(convertedAmount, toCurrency)}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Mid-market rate</p>
                <div className="flex items-center gap-1">
                  <Zap size={10} className="text-primary" />
                  <p className="text-xs font-medium text-foreground">
                    1 {fromCurrency} = {exchangeRate.toLocaleString('en-US', { maximumFractionDigits: 4 })} {toCurrency}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-border/30">
              <p className="text-xs text-muted-foreground">Estimated fee (1.5%)</p>
              <p className="text-xs font-medium text-muted-foreground">{formatAmount(fee, toCurrency)}</p>
            </div>
          </motion.div>
        )}

        {error && (
          <div className="flex items-center gap-2 text-destructive text-sm">
            <AlertCircle size={14} /> {error}
          </div>
        )}

        <AnimatePresence>
          {success && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="flex items-center gap-2 p-3 bg-emerald-400/10 border border-emerald-400/20 rounded-xl text-emerald-400 text-sm">
              <Check size={14} /> Conversion successful!
            </motion.div>
          )}
        </AnimatePresence>

        {/* Convert button — INSIDE scroll area, always last */}
        <button
          onClick={user ? handleConvert : () => base44.auth.redirectToLogin(window.location.href)}
          disabled={!amount || parseFloat(amount) <= 0 || converting || fromCurrency === toCurrency}
          className="w-full gradient-teal text-black font-bold rounded-xl text-base h-14 disabled:opacity-50 flex items-center justify-center gap-2 active:scale-95 transition-all"
        >
          {converting ? (
            <>
              <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
              Converting...
            </>
          ) : user ? (
            <>
              <ArrowLeftRight size={16} />
              Convert {fromCurrency} → {toCurrency}
            </>
          ) : (
            'Sign In to Convert'
          )}
        </button>
      </div>
    </div>
  );
}