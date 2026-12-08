'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { toast } from 'react-toastify';
import { 
  ChevronRight, 
  Wallet, 
  ArrowUpRight, 
  ShieldCheck, 
  Clock, 
  Edit3, 
  Check, 
  AlertCircle,
  CreditCard,
  Lock,
  Loader2
} from 'lucide-react';
import UserHeader from '@/components/UserHeader';

import FloatingWidgets from '@/components/FloatingWidgets';
import Footer from '@/components/Footer';
import PageLoader from '@/components/PageLoader';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';

export default function WithdrawFundsPage() {
  const { user } = useAuth();
  const walletType = 'profit';
  const [accountBalance, setAccountBalance] = useState(0.00);
  const [totalAccountBalance, setTotalAccountBalance] = useState(0.00);
  const [hasInvested, setHasInvested] = useState(true);
  const [pendingWithdrawals, setPendingWithdrawals] = useState(0.00);
  const [maxDailyLimit, setMaxDailyLimit] = useState(50000);
  const [selectedCurrencyId, setSelectedCurrencyId] = useState('bitcoin');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [feePercent, setFeePercent] = useState(5);
  const [withdrawNotice, setWithdrawNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editingCurrency, setEditingCurrency] = useState(null);
  const [editAddressInput, setEditAddressInput] = useState('');

  // Currencies state dynamically bound to backend API user wallet data
  const [currencies, setCurrencies] = useState([
    {
      id: 'bitcoin',
      name: 'BITCOIN',
      symbol: 'BTC',
      badgeColor: 'bg-[#f7931a]',
      badgeSymbol: '₿',
      iconUrl: 'https://cryptologos.cc/logos/bitcoin-btc-logo.svg?v=035',
      available: 0.00,
      pending: 0.00,
      accountId: 'Not Set',
      minWithdrawal: 20.00
    },
    {
      id: 'usdt_trc20',
      name: 'USDT(TRC20)',
      symbol: 'USDT',
      badgeColor: 'bg-[#26a17b]',
      badgeSymbol: '₮',
      iconUrl: 'https://cryptologos.cc/logos/tether-usdt-logo.svg?v=035',
      available: 0.00,
      pending: 0.00,
      accountId: 'Not Set',
      minWithdrawal: 10.00
    },
    {
      id: 'usdt_bep20',
      name: 'USDT(BEP20)',
      symbol: 'USDT',
      badgeColor: 'bg-[#f3ba2f]',
      badgeSymbol: '₮',
      iconUrl: 'https://cryptologos.cc/logos/tether-usdt-logo.svg?v=035',
      available: 0.00,
      pending: 0.00,
      accountId: 'Not Set',
      minWithdrawal: 10.00
    },
    {
      id: 'litecoin',
      name: 'LITECOIN',
      symbol: 'LTC',
      badgeColor: 'bg-[#345d9d]',
      badgeSymbol: 'Ł',
      iconUrl: 'https://cryptologos.cc/logos/litecoin-ltc-logo.svg?v=035',
      available: 0.00,
      pending: 0.00,
      accountId: 'Not Set',
      minWithdrawal: 15.00
    }
  ]);

  // Fetch live account balance, pending withdrawals & wallet addresses from backend API
  const fetchWithdrawalData = async () => {
    try {
      setLoading(true);
      let res;
      try {
        res = await api.get('/withdraw');
      } catch (e) {
        res = await api.get('/user/dashboard');
      }

      if (res && res.data) {
        const d = res.data.data || res.data;
        if (d.accountBalance !== undefined) setAccountBalance(parseFloat(d.accountBalance));
        if (d.totalBalance !== undefined) setTotalAccountBalance(parseFloat(d.totalBalance));
        if (d.hasInvested !== undefined) setHasInvested(Boolean(d.hasInvested));
        if (d.pendingWithdrawals !== undefined) setPendingWithdrawals(parseFloat(d.pendingWithdrawals));
        if (d.maxDailyWithdraw !== undefined) setMaxDailyLimit(parseFloat(d.maxDailyWithdraw));
        if (d.payoutCharge !== undefined) setFeePercent(parseFloat(d.payoutCharge));
        else if (d.feePercent !== undefined) setFeePercent(parseFloat(d.feePercent));
        if (d.withdrawNotice) setWithdrawNotice(d.withdrawNotice);
        if (d.currencies && Array.isArray(d.currencies)) {
          setCurrencies(d.currencies);
        } else if (res.data.user) {
          const u = res.data.user;
          const totalBal = parseFloat(u.balance || 0);
          const totalPending = parseFloat(u.pending_withdrawals || 0);
          const invested = Boolean(u.hasInvested);
          setTotalAccountBalance(totalBal);
          setHasInvested(invested);
          setAccountBalance(invested ? totalBal : 0);
          setPendingWithdrawals(totalPending);
        }
      }
    } catch (err) {
      console.error('Failed to load withdrawal details:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWithdrawalData();
  }, []);

  const selectedCurrency = currencies.find(c => c.id === selectedCurrencyId) || currencies[0];

  // Handle Edit Account Address
  const handleOpenEdit = (curr) => {
    setEditingCurrency(curr);
    setEditAddressInput(curr.accountId === 'Not Set' ? '' : curr.accountId);
  };

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    const cleanAddress = editAddressInput.trim();
    if (!cleanAddress) {
      toast.error('Account address cannot be empty.');
      return;
    }

    try {
      const payload = {
        currencyId: editingCurrency.id,
        accountId: cleanAddress,
        wallet_address: cleanAddress
      };

      const res = await api.post('/withdraw/account', payload);
      toast.success(res.data?.message || `Account ID updated for ${editingCurrency.name}`);
      setEditingCurrency(null);
      fetchWithdrawalData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update account address');
    }
  };

  // Handle Withdrawal Request Submission
  const handleWithdraw = async (e) => {
    e.preventDefault();
    const amountNum = parseFloat(withdrawAmount);

    if (isNaN(amountNum) || amountNum <= 0) {
      toast.error('Please enter a valid withdrawal amount.');
      return;
    }

    if (amountNum < selectedCurrency.minWithdrawal) {
      toast.error(`Minimum withdrawal amount for ${selectedCurrency.name} is $${selectedCurrency.minWithdrawal.toFixed(2)}`);
      return;
    }

    if (!hasInvested) {
      toast.error('Withdrawals require at least one active or completed investment on the platform.');
      return;
    }

    if (amountNum > selectedCurrency.available) {
      toast.error(`Insufficient balance in ${selectedCurrency.name}. You have $${selectedCurrency.available.toFixed(2)} available.`);
      return;
    }

    if (!selectedCurrency.accountId || selectedCurrency.accountId === 'Not Set') {
      toast.error(`Please set your ${selectedCurrency.name} wallet address before requesting a withdrawal.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        currencyId: selectedCurrency.id,
        currency: selectedCurrency.id,
        amount: amountNum,
        walletType,
        wallet_type: walletType
      };

      const res = await api.post('/withdraw', payload);
      toast.success(res.data?.message || 'Withdrawal request submitted successfully!');
      setWithdrawAmount('');
      fetchWithdrawalData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit withdrawal request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return <PageLoader />;
  }

  return (
    <main className="min-h-screen bg-slate-50 font-sans text-slate-800 flex flex-col justify-between">
      <UserHeader activeTab="WITHDRAW FUNDS" />


      {/* MAIN CONTAINER */}
      <section className="py-10 md:py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto w-full">
        
        {/* CARD CONTAINER (TWO COLUMNS MATCHING USER'S SCREENSHOT) */}
        <div className="bg-white rounded-lg shadow-xl border border-slate-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          
          {/* LEFT FORM / TABLE PANEL (7 cols) */}
          <div className="lg:col-span-7 p-6 sm:p-8 md:p-10 space-y-6 border-b lg:border-b-0 lg:border-r border-slate-200">
            
            {/* ACCOUNT BALANCES BAR WITH BLUE CHEVRONS */}
            <div className="space-y-1 text-sm text-slate-800 font-medium">
              <div className="flex items-center gap-1.5">
                <span className="text-[#0085d0] font-black text-base select-none">&gt;</span>
                <span>Withdrawable Balance: <strong>${accountBalance.toFixed(2)}</strong></span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[#0085d0] font-black text-base select-none">&gt;</span>
                <span>Pending Withdrawals <strong>${pendingWithdrawals.toFixed(2)}</strong></span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[#0085d0] font-black text-base select-none">&gt;</span>
                <span>Withdrawal Processing Fee: <strong className="text-indigo-700">{feePercent}%</strong></span>
              </div>
              {maxDailyLimit > 0 && (
                <div className="flex items-center gap-1.5 pt-1">
                  <span className="text-[#0085d0] font-black text-base select-none">&gt;</span>
                  <span>Daily Withdrawal Limit: <strong className="text-amber-700">${maxDailyLimit.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></span>
                </div>
              )}
            </div>

            {withdrawNotice && (
              <div className="p-3 bg-blue-50/80 border border-blue-200/80 rounded-md text-xs text-blue-900 leading-relaxed">
                <strong className="font-semibold">Notice: </strong>
                <span>{withdrawNotice}</span>
              </div>
            )}

            {/* TITLE */}
            <div>
              <h1 className="text-3xl md:text-4xl font-extrabold text-[#00529b] tracking-tight">
                Withdraw funds
              </h1>
            </div>

            {/* WITHDRAWAL CURRENCY TABLE */}
            <div className="overflow-x-auto border border-slate-300 rounded-xs shadow-2xs">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300 text-xs uppercase tracking-wider">
                    <th className="py-2.5 px-3">Processing</th>
                    <th className="py-2.5 px-3">Available</th>
                    <th className="py-2.5 px-3">Pending</th>
                    <th className="py-2.5 px-3">Account</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {currencies.map((curr) => {
                    const isSelected = selectedCurrencyId === curr.id;
                    const hasAddress = curr.accountId && curr.accountId !== 'Not Set';

                    return (
                      <tr 
                        key={curr.id}
                        onClick={() => setSelectedCurrencyId(curr.id)}
                        className={`transition-colors cursor-pointer ${
                          isSelected ? 'bg-blue-50/60 font-semibold' : 'hover:bg-slate-50'
                        }`}
                      >
                        {/* Processing Column: Radio + Single Primary Icon + Name */}
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="currencySelect"
                              checked={isSelected}
                              onChange={() => setSelectedCurrencyId(curr.id)}
                              className="w-4 h-4 text-[#0085d0] border-slate-300 focus:ring-[#0072ce] cursor-pointer"
                            />
                            {curr.iconUrl ? (
                              <img 
                                src={curr.iconUrl} 
                                alt={curr.name} 
                                className="w-6 h-6 object-contain shrink-0" 
                                onError={(e) => { e.target.style.display = 'none'; }}
                              />
                            ) : (
                              <span className={`w-6 h-6 rounded-full ${curr.badgeColor} text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs`}>
                                {curr.badgeSymbol}
                              </span>
                            )}
                            <span className="font-bold text-slate-800 text-xs sm:text-sm whitespace-nowrap">
                              {curr.name}
                            </span>
                          </div>
                        </td>

                        {/* Available Column */}
                        <td className="py-3 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                          ${curr.available.toFixed(2)}
                        </td>

                        {/* Pending Column */}
                        <td className="py-3 px-3 font-mono font-semibold text-slate-500 whitespace-nowrap">
                          ${curr.pending.toFixed(2)}
                        </td>

                        {/* Account ID / Not Set Column */}
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            {hasAddress ? (
                              <span className="font-mono text-xs text-slate-800 font-bold bg-slate-100 border border-slate-200 px-2 py-0.5 rounded truncate max-w-[120px] sm:max-w-[160px]">
                                {curr.accountId}
                              </span>
                            ) : (
                              <span className="text-xs text-amber-700 italic font-medium bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                                Not Set
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenEdit(curr);
                              }}
                              className="text-[#0085d0] hover:text-[#0072ce] font-bold text-xs underline underline-offset-2 ml-1 cursor-pointer flex items-center gap-0.5"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>{hasAddress ? 'Edit' : 'Set'}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* ELIGIBILITY STATUS MSG */}
            <div className="bg-slate-50 border border-slate-200 rounded p-3 text-xs sm:text-sm font-medium">
              {!hasInvested ? (
                <p className="text-amber-700 font-semibold">
                  Withdrawals are locked until you make at least one investment on the platform.
                  {totalAccountBalance > 0 ? ` Your current balance ($${totalAccountBalance.toFixed(2)}) can be used to invest on the Deposit page.` : ''}
                </p>
              ) : accountBalance <= 0 ? (
                <p className="text-slate-700">You have no withdrawable balance at this time.</p>
              ) : (
                <p className="text-emerald-700 font-semibold">
                  You have ${accountBalance.toFixed(2)} in your unified balance eligible for immediate withdrawal across your funded crypto wallets.
                </p>
              )}
            </div>

            {/* WITHDRAWAL FORM */}
            <div className="pt-4 border-t border-slate-200">
              <form onSubmit={handleWithdraw} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Withdrawal Amount ($ USD)
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 font-bold">
                      $
                    </span>
                    <input
                      type="number"
                      step="any"
                      placeholder="0.00"
                      value={withdrawAmount}
                      onChange={(e) => setWithdrawAmount(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded px-8 py-2.5 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0085d0] focus:ring-1 focus:ring-[#0072ce] transition-all"
                    />
                  </div>
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Selected asset: <strong className="text-slate-800">{selectedCurrency.name}</strong> (Min: ${selectedCurrency?.minWithdrawal !== undefined ? selectedCurrency.minWithdrawal.toFixed(2) : '10.00'} | Destination: <span className="font-mono text-slate-700">{selectedCurrency.accountId}</span>)
                  </span>
                </div>

                {/* DYNAMIC PLATFORM FEE SUMMARY */}
                {withdrawAmount && !isNaN(parseFloat(withdrawAmount)) && parseFloat(withdrawAmount) > 0 && (() => {
                  const reqAmt = parseFloat(withdrawAmount);
                  const feeAmt = parseFloat(((reqAmt * feePercent) / 100).toFixed(2));
                  const netAmt = Math.max(0, reqAmt - feeAmt);
                  return (
                    <div className="p-3.5 rounded text-xs border bg-slate-50 border-slate-200 text-slate-800 space-y-2">
                      <div className="flex justify-between items-center text-slate-600">
                        <span>Withdrawal Amount:</span>
                        <span className="font-semibold text-slate-900">${reqAmt.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center text-slate-600">
                        <span>Withdrawal Fee ({feePercent}%):</span>
                        <span className={feeAmt > 0 ? "text-amber-700 font-semibold" : "text-emerald-600 font-normal"}>
                          ${feeAmt.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center font-bold border-t border-slate-200 pt-2 text-slate-900">
                        <span>Net Payout (Sent to your wallet):</span>
                        <span className="text-emerald-600 font-extrabold text-sm">${netAmt.toFixed(2)}</span>
                      </div>
                    </div>
                  );
                })()}

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={isSubmitting || !hasInvested || accountBalance <= 0}
                    className="w-full sm:flex-1 bg-[#0085d0] hover:bg-[#0072ce] disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-extrabold py-3.5 px-6 rounded text-xs sm:text-sm tracking-wider uppercase transition-colors shadow-sm flex items-center justify-center cursor-pointer text-center"
                  >
                    {isSubmitting ? (
                      <span className="inline-flex items-center gap-2">
                        <span>Submitting withdrawal request</span>
                        <Loader2 className="w-4 h-4 animate-spin text-white" />
                      </span>
                    ) : (
                      'REQUEST WITHDRAWAL'
                    )}
                  </button>

                  <Link
                    href="/deposit-list"
                    className="w-full sm:w-auto text-center py-3.5 px-6 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-bold text-xs sm:text-sm uppercase tracking-wider transition-colors flex items-center justify-center"
                  >
                    Deposit Funds
                  </Link>
                </div>
              </form>
            </div>

          </div>

          {/* RIGHT VISUAL PANEL (5 cols) */}
          <div className="lg:col-span-5 bg-slate-900 flex flex-col justify-between p-6 sm:p-8 relative overflow-hidden text-white">
            
            {/* ATM Visual Card */}
            <div className="relative w-full h-[260px] sm:h-[320px] md:h-[360px] rounded-lg overflow-hidden shadow-lg border border-slate-700">
              <Image
                src="/images/withdraw-atm.jpg"
                alt="Automated teller machine cash withdrawal"
                fill
                priority
                className="object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent"></div>
              
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-blue-600/90 text-xs font-bold uppercase tracking-wider text-white mb-1.5 shadow-xs">
                  <CreditCard className="w-3.5 h-3.5" />
                  Instant Cashout
                </div>
                <h3 className="text-base font-extrabold text-white">
                  Fast & Automated Payouts
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed mt-0.5">
                  Automated daemon relays broadcast crypto withdrawals direct to your personal wallet address with transparent fees.
                </p>
              </div>
            </div>

            {/* WITHDRAWAL POLICY DETAILS */}
            <div className="mt-6 bg-slate-800/80 p-5 rounded-lg border border-slate-700/80 shadow-xs space-y-3">
              <div className="flex items-center gap-2 text-white font-bold text-sm">
                <ShieldCheck className="w-4 h-4 text-[#0085d0]" />
                Withdrawal Rules & Guarantees
              </div>
              <ul className="text-xs text-slate-300 space-y-2 list-disc pl-4 leading-relaxed">
                <li>
                  <strong className="text-white">Unified Balance Payouts:</strong> Withdrawals are processed from your available balance (earnings and returned capital) with a {feePercent}% platform fee.
                </li>
                <li>
                  <strong className="text-white">Investment Requirement:</strong> At least one active or completed investment on the platform is required before withdrawals are enabled.
                </li>
                <li>
                  <strong className="text-white">Processing Time:</strong> Automated processing dispatched within 1 - 60 minutes.
                </li>
                <li>
                  <strong className="text-white">Wallet Address Accuracy:</strong> Ensure your destination account address is correct before requesting.
                </li>
              </ul>
            </div>

          </div>

        </div>

      </section>

      {/* EDIT ACCOUNT WALLET MODAL */}
      {editingCurrency && (
        <div onClick={() => setEditingCurrency(null)} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200 cursor-pointer">
          <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-200 cursor-default">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-base">
                <Edit3 className="w-4 h-4 text-[#0085d0]" />
                Edit {editingCurrency.name} Account ID
              </div>
              <button
                onClick={() => setEditingCurrency(null)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveAddress} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Destination Wallet Address / Account ID
                </label>
                <input
                  type="text"
                  required
                  value={editAddressInput}
                  onChange={(e) => setEditAddressInput(e.target.value)}
                  placeholder="Enter wallet address or account ID"
                  className="w-full bg-white border border-slate-300 rounded px-3.5 py-2.5 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0085d0] focus:ring-1 focus:ring-[#0072ce] transition-all"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCurrency(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-800 rounded border border-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold bg-[#0085d0] hover:bg-[#0072ce] text-white rounded uppercase tracking-wider transition-colors shadow-xs cursor-pointer"
                >
                  Save Address
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <FloatingWidgets />
      <Footer />
    </main>
  );
}
