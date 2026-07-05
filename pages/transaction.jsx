import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Search, Filter } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { base44 } from '@/api/base44Client';
import TransactionItem from '@/components/transaction/TransactionItem';

const FILTERS = ['all', 'fund', 'convert', 'send', 'receive'];

export default function Transactions() {
  const [user, setUser] = useState(null);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const queryClient = useQueryClient();

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  // Real-time: re-fetch when any transaction is created/updated in DB
  useEffect(() => {
    if (!user) return;
    const unsub = base44.entities.Transaction.subscribe(() => {
      queryClient.invalidateQueries({ queryKey: ['transactions', user.email] });
    });
    return unsub;
  }, [user, queryClient]);

  const { data: transactions = [], isLoading } = useQuery({
    queryKey: ['transactions', user?.email],
    enabled: !!user,
    queryFn: () => base44.entities.Transaction.filter({ user_email: user.email }, '-created_date', 100),
  });

  const filtered = transactions.filter(tx => {
    const matchesFilter = filter === 'all' || tx.type === filter;
    const matchesSearch = !search ||
      tx.from_currency?.toLowerCase().includes(search.toLowerCase()) ||
      tx.to_currency?.toLowerCase().includes(search.toLowerCase()) ||
      tx.note?.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
      <div>
        <h1 className="text-xl font-space font-bold">Transaction History</h1>
        <p className="text-sm text-muted-foreground">{transactions.length} total transactions</p>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search transactions..."
          className="pl-9 bg-secondary border-border h-10 rounded-xl"
        />
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
        {FILTERS.map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
              filter === f
                ? 'bg-primary/20 text-primary border border-primary/30'
                : 'glass text-muted-foreground hover:text-foreground border border-border/50'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Transactions List */}
      {isLoading ? (
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-16 glass rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-16"
        >
          <div className="text-4xl mb-3">📭</div>
          <p className="font-semibold text-foreground">No transactions yet</p>
          <p className="text-sm text-muted-foreground mt-1">Fund a wallet or make a conversion to get started</p>
        </motion.div>
      ) : (
        <div className="space-y-2">
          {filtered.map((tx, i) => (
            <motion.div
              key={tx.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
            >
              <TransactionItem tx={tx} />
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}