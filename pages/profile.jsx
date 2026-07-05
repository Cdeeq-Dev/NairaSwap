import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  LogOut, Shield, Bell, ChevronRight, Mail, Wallet as WalletIcon,
  Phone, Globe, BadgeCheck, Settings, HelpCircle, FileText, Star,
  CreditCard, Users
} from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { getCountryByCode } from '@/lib/countries';
import { CURRENCIES } from '@/lib/currencies';
import AccountNumber from '@/components/wallet/AccountNumber';

export default function Profile() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  const { data: wallets = [] } = useQuery({
    queryKey: ['wallets-profile', user?.email],
    enabled: !!user,
    queryFn: () => base44.entities.Wallet.filter({ user_email: user.email }),
  });

  const { data: accountNumberRecord } = useQuery({
    queryKey: ['account-number', user?.email],
    enabled: !!user,
    queryFn: async () => {
      const records = await base44.entities.AccountNumbers.filter({ user_email: user.email });
      return records[0] || null;
    },
  });

  const { data: transactions = [] } = useQuery({
    queryKey: ['txs-profile', user?.email],
    enabled: !!user,
    queryFn: () => base44.entities.Transaction.filter({ user_email: user.email }),
  });

  const activeWallets = wallets.filter(w => w.balance > 0).length;
  const country = user?.country ? getCountryByCode(user.country) : null;
  const homeCurr = CURRENCIES[user?.home_currency || 'NGN'];
  const initials = user?.full_name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?';

  const sections = [
    {
      title: 'Account',
      items: [
        { icon: Mail,       color: 'bg-blue-500',   label: 'Email Address',   value: user?.email || '—' },
        { icon: Phone,      color: 'bg-green-500',  label: 'Account Number',  value: accountNumberRecord?.account_number || user?.phone_number || 'Not set' },
        { icon: Globe,      color: 'bg-purple-500', label: 'Country',         value: country ? `${country.flag} ${country.name}` : 'Not set' },
        { icon: WalletIcon, color: 'bg-orange-500', label: 'Home Currency',   value: homeCurr ? `${homeCurr.flag} ${homeCurr.code}` : 'NGN' },
      ]
    },
    {
      title: 'Services',
      items: [
        { icon: CreditCard, color: 'bg-teal-500',  label: 'My Cards',         value: 'Manage debit cards' },
        { icon: Users,      color: 'bg-pink-500',  label: 'Referrals',        value: 'Invite friends, earn rewards' },
        { icon: Star,       color: 'bg-yellow-500',label: 'Rewards',          value: 'Your points & cashback' },
      ]
    },
    {
      title: 'Settings & Support',
      items: [
        { icon: Shield,     color: 'bg-indigo-500', label: 'Security',        value: 'Password & 2FA' },
        { icon: Bell,       color: 'bg-rose-500',   label: 'Notifications',   value: 'Alerts & reminders' },
        { icon: Settings,   color: 'bg-gray-500',   label: 'Preferences',     value: 'App settings' },
        { icon: HelpCircle, color: 'bg-cyan-500',   label: 'Help & Support',  value: 'FAQs & contact us' },
        { icon: FileText,   color: 'bg-lime-600',   label: 'Legal',           value: 'Terms & Privacy Policy' },
      ]
    }
  ];

  return (
    <div className="max-w-md mx-auto pb-24">
      {/* Header */}
      <div
        className="flex flex-col items-center pt-10 pb-8 px-5"
        style={{ background: 'linear-gradient(160deg, #0a1628 0%, #0f2040 100%)' }}
      >
        {/* Avatar */}
        <div className="relative mb-3">
          <div className="w-24 h-24 rounded-full gradient-teal flex items-center justify-center shadow-2xl shadow-primary/30">
            <span className="text-3xl font-space font-bold text-black">{initials}</span>
          </div>
          {user?.phone_number && (
            <div className="absolute -bottom-1 -right-1 w-7 h-7 bg-emerald-500 rounded-full flex items-center justify-center border-2 border-background">
              <BadgeCheck size={14} className="text-white" />
            </div>
          )}
        </div>

        <h2 className="text-xl font-space font-bold text-white">{user?.full_name || 'User'}</h2>
        <p className="text-sm text-white/50 mt-0.5">{user?.phone_number || user?.email}</p>

        {/* Stats */}
        <div className="flex gap-6 mt-5">
          <div className="text-center">
            <p className="text-2xl font-space font-bold text-white">{transactions.length}</p>
            <p className="text-xs text-white/50 mt-0.5">Transfers</p>
          </div>
          <div className="w-px bg-white/10" />
          <div className="text-center">
            <p className="text-2xl font-space font-bold text-white">{activeWallets}</p>
            <p className="text-xs text-white/50 mt-0.5">Active Wallets</p>
          </div>
          <div className="w-px bg-white/10" />
          <div className="text-center">
            <p className="text-2xl font-space font-bold text-primary">★ 4.8</p>
            <p className="text-xs text-white/50 mt-0.5">Rating</p>
          </div>
        </div>
      </div>

      {/* Account Number Card */}
      {accountNumberRecord && (
        <div className="px-4 mt-4">
          <AccountNumber accountNumber={accountNumberRecord.account_number} />
        </div>
      )}

      {/* Sections */}
      <div className="px-4 space-y-5 mt-5">
        {sections.map((section) => (
          <div key={section.title}>
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 px-1">{section.title}</p>
            <div className="bg-card rounded-2xl border border-border/30 overflow-hidden divide-y divide-border/20">
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.label}
                    whileTap={{ scale: 0.98 }}
                    className="flex items-center gap-3 p-4 cursor-pointer hover:bg-secondary/40 transition-colors"
                  >
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${item.color}`}>
                      <Icon size={16} className="text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-foreground">{item.label}</p>
                      <p className="text-xs text-muted-foreground truncate">{item.value}</p>
                    </div>
                    <ChevronRight size={15} className="text-muted-foreground flex-shrink-0" />
                  </motion.div>
                );
              })}
            </div>
          </div>
        ))}

        {/* Sign Out */}
        <button
          onClick={() => base44.auth.logout()}
          className="w-full flex items-center justify-center gap-2 h-14 rounded-2xl border border-destructive/30 text-destructive hover:bg-destructive/10 transition-colors font-bold text-sm"
        >
          <LogOut size={16} />
          Sign Out
        </button>
      </div>
    </div>
  );
}