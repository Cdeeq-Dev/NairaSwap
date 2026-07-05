import { useState, useEffect, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Plus, ArrowLeftRight, Send, Tv, ChevronRight, Bell, LogIn } from 'lucide-react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { SUPPORTED_CURRENCIES, WALLET_CURRENCIES, CURRENCIES, formatAmount } from '@/lib/currencies';
import { fetchExchangeRates, convertAmount } from '@/lib/exchangeRates';
import FundWalletModal from '@/components/wallet/FundWalletModal.jsx';
import TransactionItem from '@/components/transaction/TransactionItem';
import SendMoneyModal from '@/components/dashboard/SendMoneyModal';
import Airtime from '@/pages/Airtime.jsx';
import { getCountryByCode } from '@/lib/countries';

function QuickAction({ icon: Icon, label, color, onClick, to }) {
  const inner = (
    <motion.div whileTap={{ scale: 0.93 }} className="flex flex-col items-center gap-2">
      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg ${color}`}>
        <Icon size={22} className="text-white" />
      </div>
      <span className="text-xs font-semibold text-foreground">{label}</span>
    </motion.div>
  );
  if (to) return <Link to={to}>{inner}</Link>;
  return <button onClick={onClick}>{inner}</button>;
}

export default function Dashboard() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [fundingWallet, setFundingWallet] = useState(null);
  const [showSend, setShowSend] = useState(false);
  const [showAirtime, setShowAirtime] = useState(false);
  const [rates, setRates] = useState({});
  const [balanceHidden, setBalanceHidden] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    base44.auth.me().then((u) => { setUser(u); setAuthChecked(true); }).catch(() => setAuthChecked(true));
    fetchExchangeRates().then(setRates);
  }, []);

  // Real-time subscriptions — invalidate queries whenever wallets or transactions change in DB
  useEffect(() => {
    if (!user) return;
    const unsubWallets = base44.entities.Wallet.subscribe(() => {
      queryClient.invalidateQueries({ queryKey: ['wallets', user.email] });
    });
    const unsubTxs = base44.entities.Transaction.subscribe(() => {
      queryClient.invalidateQueries({ queryKey: ['recent-transactions', user.email] });
    });
    return () => { unsubWallets(); unsubTxs(); };
  }, [user, queryClient]);

  const { data: wallets = [], refetch: refetchWallets } = useQuery({
    queryKey: ['wallets', user?.email],
    enabled: !!user,
    queryFn: async () => {
      let existing = await base44.entities.Wallet.filter({ user_email: user.email });
      const existingCodes = existing.map((w) => w.currency);
      const missing = SUPPORTED_CURRENCIES.filter((c) => !existingCodes.includes(c));
      if (missing.length) {
        await Promise.all(missing.map((c) =>
          base44.entities.Wallet.create({ user_email: user.email, currency: c, balance: 0 })
        ));
        existing = await base44.entities.Wallet.filter({ user_email: user.email });
      }
      return SUPPORTED_CURRENCIES.map((code) => existing.find((w) => w.currency === code)).filter(Boolean);
    }
  });

  const { data: recentTxs = [] } = useQuery({
    queryKey: ['recent-transactions', user?.email],
    enabled: !!user,
    queryFn: () => base44.entities.Transaction.filter({ user_email: user.email }, '-created_date', 5)
  });

  const homeCurrency = user?.home_currency || 'NGN';
  const homeCurr = CURRENCIES[homeCurrency];
  const country = user?.country ? getCountryByCode(user.country) : null;
  const isGuest = authChecked && !user;

  const totalInHome = wallets.reduce((sum, w) => {
    if (!Object.keys(rates).length) return sum;
    return sum + convertAmount(w.balance, w.currency, homeCurrency, rates);
  }, 0);

  return (
    <div className="max-w-2xl mx-auto">
      {/* Dark Header */}
      <div
        className="px-5 pt-6 pb-8 relative overflow-hidden"
        style={{ background: 'linear-gradient(160deg, #0a1628 0%, #0f2040 60%, #0d1a35 100%)' }}
      >
        <div className="absolute top-0 right-0 w-64 h-64 rounded-full opacity-5 blur-3xl bg-primary" />

        {/* Greeting */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <p className="text-sm text-white/60">
              {isGuest ? 'Welcome to' : `Good ${getGreeting()},`}
            </p>
            <h1 className="text-xl font-space font-bold text-white flex items-center gap-2">
              {isGuest ? 'NairaSwap 👋' : `${user?.full_name?.split(' ')[0] || 'User'} 👋`}
              {country && <span className="text-xl">{country.flag}</span>}
            </h1>
          </div>
          {!isGuest && (
            <button className="w-10 h-10 rounded-2xl flex items-center justify-center bg-white/10 border border-white/15 hover:bg-white/15 transition-colors">
              <Bell size={17} className="text-white/80" />
            </button>
          )}
        </div>

        {/* Balance Card */}
        <div className="relative">
          {isGuest ? (
            <div>
              <p className="text-sm text-white/50 mb-1">Total Balance</p>
              <div className="text-4xl font-space font-bold text-white/30 mb-4 select-none">••••••</div>
              <button
                onClick={() => base44.auth.redirectToLogin(window.location.href)}
                className="flex items-center gap-2 bg-primary text-black font-bold px-6 py-3 rounded-2xl text-sm shadow-lg shadow-primary/30"
              >
                <LogIn size={15} /> Sign In to NairaSwap
              </button>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-2 mb-1">
                <p className="text-sm text-white/50">Total Balance ({homeCurrency})</p>
                <button onClick={() => setBalanceHidden(v => !v)} className="text-white/50 hover:text-white/80 transition-colors">
                  {balanceHidden ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              <p className="text-4xl font-space font-bold text-white mb-1">
                {balanceHidden ? '••••••' : `${homeCurr?.symbol}${totalInHome.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              </p>
              <p className="text-xs text-white/40">Across {wallets.filter(w => w.balance > 0).length} active wallets</p>
            </div>
          )}
        </div>
      </div>

      <div className="px-4 -mt-4 space-y-5 pb-24">
        {/* Quick Actions */}
        <div className="bg-card rounded-3xl p-5 shadow-xl border border-border/30">
          <div className="grid grid-cols-2 gap-4">
            <QuickAction icon={Send} label="Send" color="bg-primary" onClick={() => user ? setShowSend(true) : base44.auth.redirectToLogin(window.location.href)} />
            <QuickAction icon={Plus} label="Add Money" color="bg-purple-500" onClick={() => {
              if (!user) { base44.auth.redirectToLogin(window.location.href); return; }
              const w = wallets.find(w => w.currency === homeCurrency) || wallets[0];
              if (w) setFundingWallet(w);
            }} />
            <QuickAction icon={ArrowLeftRight} label="Convert" color="bg-blue-500" to="/convert" />
            <QuickAction icon={Tv} label="Airtime" color="bg-rose-500" onClick={() => user ? setShowAirtime(true) : base44.auth.redirectToLogin(window.location.href)} />
          </div>
        </div>

        {/* My Wallets */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-foreground">My Wallets</h2>
            <Link to="/wallets" className="text-xs text-primary flex items-center gap-1">View all <ChevronRight size={12} /></Link>
          </div>
          {isGuest ? (
            <div className="bg-card rounded-2xl p-5 border border-border/30 text-center">
              <p className="text-sm text-muted-foreground">Sign in to view your wallets</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {wallets.filter(w => WALLET_CURRENCIES.includes(w.currency)).slice(0, 4).map((wallet, i) => {
                const curr = CURRENCIES[wallet.currency];
                return (
                  <motion.div
                    key={wallet.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.07 }}
                    onClick={() => setFundingWallet(wallet)}
                    className="bg-card rounded-2xl p-4 border border-border/30 cursor-pointer hover:border-primary/30 transition-colors shadow-sm"
                  >
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 rounded-xl flex items-center justify-center text-base" style={{ background: `${curr?.color}20` }}>
                        {curr?.flag}
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">{curr?.code}</p>
                      </div>
                    </div>
                    <p className="text-base font-space font-bold text-foreground">
                      {balanceHidden ? '••••' : formatAmount(wallet.balance, wallet.currency)}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Transactions */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-foreground">Recent Activity</h2>
            {!isGuest && recentTxs.length > 0 && (
              <Link to="/transactions" className="text-xs text-primary flex items-center gap-1">View all <ChevronRight size={12} /></Link>
            )}
          </div>
          {isGuest ? (
            <div className="bg-card rounded-2xl p-5 border border-border/30 text-center">
              <p className="text-sm text-muted-foreground">Sign in to view transactions</p>
            </div>
          ) : recentTxs.length === 0 ? (
            <div className="bg-card rounded-2xl p-8 border border-border/30 text-center">
              <p className="text-3xl mb-2">📭</p>
              <p className="text-sm text-muted-foreground">No transactions yet</p>
            </div>
          ) : (
            <div className="bg-card rounded-2xl border border-border/30 overflow-hidden divide-y divide-border/30">
              {recentTxs.map((tx) => <TransactionItem key={tx.id} tx={tx} />)}
            </div>
          )}
        </div>
      </div>

      {fundingWallet && (
        <FundWalletModal wallet={fundingWallet} onClose={() => setFundingWallet(null)} onSuccess={refetchWallets} />
      )}
      {showSend && user && (
        <SendMoneyModal
          user={user}
          wallets={wallets}
          rates={rates}
          onClose={() => setShowSend(false)}
          onSuccess={refetchWallets}
        />
      )}
      {showAirtime && user && (
        <Airtime onClose={() => { setShowAirtime(false); refetchWallets(); }} />
      )}
    </div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}