import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, Delete, Check } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { formatAmount } from '@/lib/currencies';
import PinModal from '@/components/dashboard/PinModal';

const NETWORKS = [
  { id: 'mtn',     label: 'MTN',    color: 'bg-yellow-400', text: 'text-black' },
  { id: 'airtel',  label: 'Airtel', color: 'bg-red-500',    text: 'text-white' },
  { id: 'glo',     label: 'Glo',    color: 'bg-green-500',  text: 'text-white' },
  { id: '9mobile', label: '9mobile',color: 'bg-emerald-600',text: 'text-white' },
];

const AMOUNTS = [50, 100, 200, 500, 1000];

export default function Airtime({ onClose }) {
  const [user, setUser] = useState(null);
  const [ngnWallet, setNgnWallet] = useState(null);
  const [phone, setPhone] = useState('');
  const [network, setNetwork] = useState('mtn');
  const [amount, setAmount] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      setUser(u);
      const wallets = await base44.entities.Wallet.filter({ user_email: u.email });
      setNgnWallet(wallets.find(w => w.currency === 'NGN') || null);
    }).catch(() => {});
  }, []);

  const handleDigit = (d) => {
    if (phone.length >= 11) return;
    setPhone(p => p + d);
  };
  const handleBackspace = () => setPhone(p => p.slice(0, -1));

  const handleBuy = () => {
    const num = parseFloat(amount);
    if (!phone || phone.length < 10) { setError('Enter a valid phone number'); return; }
    if (!num || num <= 0) { setError('Select or enter an amount'); return; }
    if (!ngnWallet || ngnWallet.balance < num) { setError('Insufficient NGN balance'); return; }
    setError('');
    setShowPin(true);
  };

  const handlePinConfirmed = async () => {
    setShowPin(false);
    const num = parseFloat(amount);
    await base44.entities.Wallet.update(ngnWallet.id, { balance: ngnWallet.balance - num });
    await base44.entities.Transaction.create({
      user_email: user.email,
      type: 'send',
      from_currency: 'NGN',
      to_currency: 'NGN',
      from_amount: num,
      to_amount: num,
      rate: 1,
      fee: 0,
      status: 'completed',
      note: `Airtime ₦${num} → ${phone} (${network.toUpperCase()})`,
    });
    setDone(true);
  };

  const net = NETWORKS.find(n => n.id === network);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-md glass-strong rounded-t-3xl border border-white/10 flex flex-col"
        style={{ maxHeight: '90vh' }}
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-1 flex-shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-2 pb-4 border-b border-border/30 flex-shrink-0">
          <h2 className="text-lg font-space font-bold">Buy Airtime</h2>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-secondary transition-colors"><X size={18} /></button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto flex-1" style={{ WebkitOverflowScrolling: 'touch' }}>
          {done ? (
            <div className="text-center py-10 px-5 space-y-4">
              <div className="w-20 h-20 rounded-full bg-emerald-500 flex items-center justify-center mx-auto shadow-xl shadow-emerald-500/30">
                <Check size={36} className="text-white" strokeWidth={3} />
              </div>
              <p className="text-xl font-space font-bold">Airtime Sent!</p>
              <p className="text-muted-foreground text-sm">₦{amount} airtime sent to <span className="text-foreground font-bold">{phone}</span> on {net?.label}</p>
              <button onClick={onClose} className="w-full h-12 gradient-teal text-black font-bold rounded-xl text-base mt-2">Done</button>
            </div>
          ) : (
            <div className="px-4 py-4 space-y-4" style={{ paddingBottom: '120px' }}>
              {/* Network selector */}
              <div>
                <p className="text-xs text-muted-foreground font-medium mb-2">Select Network</p>
                <div className="grid grid-cols-4 gap-2">
                  {NETWORKS.map(n => (
                    <button
                      key={n.id}
                      onClick={() => setNetwork(n.id)}
                      className={`py-2 rounded-xl text-xs font-bold transition-all border-2 ${n.color} ${n.text} ${network === n.id ? 'border-white scale-105 shadow-lg' : 'border-transparent opacity-60'}`}
                    >
                      {n.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Phone display */}
              <div className="glass rounded-xl px-4 py-3 border border-border/50">
                <p className="text-xs text-muted-foreground mb-0.5">Phone Number</p>
                <p className="text-2xl font-space font-bold tracking-widest min-h-[2rem] break-all">
                  {phone || <span className="text-muted-foreground/40">0XX XXX XXXX</span>}
                </p>
              </div>

              {/* Amount buttons */}
              <div>
                <p className="text-xs text-muted-foreground font-medium mb-2">Select Amount (₦)</p>
                <div className="grid grid-cols-5 gap-1.5">
                  {AMOUNTS.map(a => (
                    <button
                      key={a}
                      onClick={() => setAmount(String(a))}
                      className={`py-2 rounded-xl text-xs font-bold border transition-all ${amount === String(a) ? 'bg-primary/20 text-primary border-primary/40' : 'glass border-border/50 text-muted-foreground hover:text-foreground'}`}
                    >
                      ₦{a}
                    </button>
                  ))}
                </div>
              </div>

              {/* NGN balance */}
              {ngnWallet && (
                <p className="text-xs text-muted-foreground text-right">
                  NGN Balance: <span className="text-foreground font-semibold">{formatAmount(ngnWallet.balance, 'NGN')}</span>
                </p>
              )}

              {error && <p className="text-xs text-destructive font-medium">{error}</p>}

              {/* Number Pad */}
              <div className="grid grid-cols-3 gap-2">
                {[1,2,3,4,5,6,7,8,9].map(d => (
                  <button
                    key={d}
                    onClick={() => handleDigit(String(d))}
                    className="h-12 rounded-2xl glass border border-border/40 text-xl font-bold hover:bg-primary/10 hover:border-primary/30 active:scale-95 transition-all"
                  >
                    {d}
                  </button>
                ))}
                <div />
                <button onClick={() => handleDigit('0')} className="h-12 rounded-2xl glass border border-border/40 text-xl font-bold hover:bg-primary/10 hover:border-primary/30 active:scale-95 transition-all">0</button>
                <button onClick={handleBackspace} className="h-12 rounded-2xl glass border border-border/40 flex items-center justify-center hover:bg-destructive/10 active:scale-95 transition-all">
                  <Delete size={18} className="text-muted-foreground" />
                </button>
              </div>

              {/* Buy button — inside scroll area, always reachable */}
              <button
                onClick={handleBuy}
                className="w-full h-14 gradient-teal text-black font-bold rounded-2xl text-base shadow-lg shadow-primary/20"
              >
                Buy Airtime {amount ? `₦${amount}` : ''}
              </button>
            </div>
          )}
        </div>
      </motion.div>

      {showPin && user && (
        <PinModal
          userEmail={user.email}
          onConfirm={handlePinConfirmed}
          onClose={() => setShowPin(false)}
        />
      )}
    </div>
  );
}