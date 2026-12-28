//+------------------------------------------------------------------+
//|                                            DeltaVRO_Cent_Flow.mq5|
//|                        ∆ + V + R + Ø = ∆VRØ Execution Engine     |
//|                        Target: XAUUSD Cent Account Compounding   |
//+------------------------------------------------------------------+
#property copyright "∆VRØ Quantitative Flow"
#property version   "1.00"
#property strict

#include <Trade\Trade.mqh>
CTrade trade;

//--- 💧🌊 LIQUIDITY & SESSION INPUTS
input int      MagicNumber          = 888999;   // Unique EA ID
input int      MaxSpreadPoints      = 35;       // 💧 Max allowed Gold spread (points)
input int      SlippagePoints       = 20;       // Max execution slippage

//--- ∆ (DELTA) WAVE VELOCITY INPUTS
input int      DeltaLookbackTicks   = 10;       // Number of ticks to measure ∆ velocity
input double   MinDeltaPoints       = 15.0;     // ∆ Minimum price move (points) to trigger flow
input double   GridStepPoints       = 50.0;     // 🌊 Minimum distance between same-direction orders
input int      MaxOrdersPerSide     = 10;       // Cap per direction to prevent instant margin freeze

//--- V (VOLUME) REAL-TIME COMPOUNDING INPUTS
input double   CompoundStepUSC      = 500.0;    // Equity step in USC (e.g., every 500 USC = +BaseLot)
input double   BaseLotUnit          = 0.01;     // Cent lot increment per step
input double   MaxTotalLotsCap      = 50.0;     // Hard cap on total combined open lots

//--- R (RETURN) BASKET HARVEST INPUTS
input double   BaseBasketTargetUSC  = 15.0;     // Base profit target in USC per 0.01 lot

//--- Ø (ZERO) KILL-SWITCH & HIGH-WATER MARK INPUTS
input double   MaxDrawdownFromPeak  = 25.0;     // Ø Emergency flatten if equity drops X% from peak
input int      CooldownSeconds      = 5;        // Pause after Ø reset before restarting ∆VRØ loop

//--- Global State Variables
double tickBuffer[];
double peakEquity = 0.0;
datetime lastResetTime = 0;

//+------------------------------------------------------------------+
//| Expert initialization function                                   |
//+------------------------------------------------------------------+
int OnInit()
{
   trade.SetExpertMagicNumber(MagicNumber);
   trade.SetDeviationInPoints(SlippagePoints);
   trade.SetTypeFilling(ORDER_FILLING_IOC);
   
   ArrayResize(tickBuffer, DeltaLookbackTicks);
   ArrayInitialize(tickBuffer, SymbolInfoDouble(_Symbol, SYMBOL_BID));
   
   peakEquity = AccountInfoDouble(ACCOUNT_EQUITY);
   return(INIT_SUCCEEDED);
}

//+------------------------------------------------------------------+
//| Expert tick function: ∆ + V + R + Ø = ∆VRØ                       |
//+------------------------------------------------------------------+
void OnTick()
{
   double equity  = AccountInfoDouble(ACCOUNT_EQUITY);
   double balance = AccountInfoDouble(ACCOUNT_BALANCE);
   if(equity > peakEquity) peakEquity = equity;

   //--- Update 💧🌊 Tick Buffer for ∆ Velocity
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double point = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
   
   for(int i = DeltaLookbackTicks - 1; i > 0; i--)
      tickBuffer[i] = tickBuffer[i - 1];
   tickBuffer[0] = bid;

   //--- Calculate Current Position Metrics
   int buyCount = 0, sellCount = 0;
   double totalLots = 0.0, netFloatingProfit = 0.0;
   double lastBuyPrice = 0.0, lastSellPrice = 0.0;
   
   GetPortfolioState(buyCount, sellCount, totalLots, netFloatingProfit, lastBuyPrice, lastSellPrice);

   //--- 1. CHECK Ø (HIGH-WATER-MARK KILL-SWITCH)
   double drawdownPct = (peakEquity > 0) ? ((peakEquity - equity) / peakEquity) * 100.0 : 0.0;
   if(totalLots > 0 && drawdownPct >= MaxDrawdownFromPeak)
   {
      ExecuteZeroFlatten("Ø HIGH-WATER-MARK PROTECTION TRIGGERED");
      peakEquity = AccountInfoDouble(ACCOUNT_EQUITY); // Reset peak to new protected floor
      lastResetTime = TimeCurrent();
      return;
   }

   //--- 2. CHECK R (RETURN — DYNAMIC BASKET PROFIT HARVEST)
   double activeUnitRatio = MathMax(1.0, totalLots / BaseLotUnit);
   double dynamicTargetUSC = BaseBasketTargetUSC * activeUnitRatio;

   if(totalLots > 0 && netFloatingProfit >= dynamicTargetUSC)
   {
      ExecuteZeroFlatten("R BASKET PROFIT HARVESTED -> Ø RESET");
      lastResetTime = TimeCurrent();
      return;
   }

   //--- Cooldown check after Ø flatten
   if(TimeCurrent() - lastResetTime < CooldownSeconds) return;

   //--- 💧 LIQUIDITY CHECK (Spread Filter)
   long currentSpread = SymbolInfoInteger(_Symbol, SYMBOL_SPREAD);
   if(currentSpread > MaxSpreadPoints) return;

   //--- 3. CALCULATE ∆ (DELTA VELOCITY)
   double deltaPoints = (tickBuffer[0] - tickBuffer[DeltaLookbackTicks - 1]) / point;

   //--- 4. CALCULATE V (DYNAMIC COMPOUNDING VOLUME)
   double rawLot = (equity / CompoundStepUSC) * BaseLotUnit;
   double minLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double stepLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);
   
   rawLot = MathFloor(rawLot / stepLot) * stepLot;
   rawLot = MathMax(minLot, rawLot);

   if(totalLots + rawLot > MaxTotalLotsCap) return;

   //--- 5. EXECUTE ∆VRØ WAVE ENTRIES
   // Bullish Wave Surge -> Buy Flow
   if(deltaPoints >= MinDeltaPoints && buyCount < MaxOrdersPerSide)
   {
      if(buyCount == 0 || MathAbs(ask - lastBuyPrice) >= GridStepPoints * point)
      {
         ExecuteSplitOrder(ORDER_TYPE_BUY, rawLot, ask);
      }
   }

   // Bearish Wave Surge -> Sell Flow
   if(deltaPoints <= -MinDeltaPoints && sellCount < MaxOrdersPerSide)
   {
      if(sellCount == 0 || MathAbs(bid - lastSellPrice) >= GridStepPoints * point)
      {
         ExecuteSplitOrder(ORDER_TYPE_SELL, rawLot, bid);
      }
   }

   //--- Update Live Dashboard
   Comment(StringFormat(
      "💧🌊 ∆ + V + R + Ø = ∆VRØ ENGINE\n" +
      "-----------------------------------\n" +
      "Equity: %.2f USC | Peak: %.2f USC (DD: %.1f%%)\n" +
      "∆ Velocity: %.1f pts | Spread: %d pts\n" +
      "V Next Lot: %.2f | Open Lots: %.2f\n" +
      "R Floating: %.2f / %.2f USC Target",
      equity, peakEquity, drawdownPct, deltaPoints, currentSpread, rawLot, totalLots, netFloatingProfit, dynamicTargetUSC
   ));
}

//+------------------------------------------------------------------+
//| V: Auto-Split Order Execution to Bypass Broker Cent Lot Caps     |
//+------------------------------------------------------------------+
void ExecuteSplitOrder(ENUM_ORDER_TYPE orderType, double totalVolume, double price)
{
   double maxBrokerLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);
   double minBrokerLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double remaining = totalVolume;

   while(remaining >= minBrokerLot)
   {
      double chunk = MathMin(remaining, maxBrokerLot);
      chunk = NormalizeDouble(chunk, 2);
      
      if(orderType == ORDER_TYPE_BUY)
         trade.Buy(chunk, _Symbol, price, 0, 0, "∆VRØ_BUY");
      else
         trade.Sell(chunk, _Symbol, price, 0, 0, "∆VRØ_SELL");
         
      remaining = NormalizeDouble(remaining - chunk, 2);
   }
}

//+------------------------------------------------------------------+
//| Ø: Instant Flatten All Open Positions Back to Zero Exposure      |
//+------------------------------------------------------------------+
void ExecuteZeroFlatten(string reason)
{
   Print("∆VRØ EVENT: ", reason);
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(PositionSelectByTicket(ticket))
      {
         if(PositionGetString(POSITION_SYMBOL) == _Symbol && 
            PositionGetInteger(POSITION_MAGIC) == MagicNumber)
         {
            trade.PositionClose(ticket);
         }
      }
   }
}

//+------------------------------------------------------------------+
//| Helper: Scan Active ∆VRØ Basket State                            |
//+------------------------------------------------------------------+
void GetPortfolioState(int &buys, int &sells, double &lots, double &profit, double &lastBuy, double &lastSell)
{
   ulong latestBuyTime = 0, latestSellTime = 0;

   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(PositionSelectByTicket(ticket))
      {
         if(PositionGetString(POSITION_SYMBOL) == _Symbol && 
            PositionGetInteger(POSITION_MAGIC) == MagicNumber)
         {
            double vol = PositionGetDouble(POSITION_VOLUME);
            double pnl = PositionGetDouble(POSITION_PROFIT) + PositionGetDouble(POSITION_SWAP);
            double openPrice = PositionGetDouble(POSITION_PRICE_OPEN);
            ulong openTime = (ulong)PositionGetInteger(POSITION_TIME_MSC);
            long type = PositionGetInteger(POSITION_TYPE);

            lots += vol;
            profit += pnl;

            if(type == POSITION_TYPE_BUY)
            {
               buys++;
               if(openTime > latestBuyTime) { latestBuyTime = openTime; lastBuy = openPrice; }
            }
            else if(type == POSITION_TYPE_SELL)
            {
               sells++;
               if(openTime > latestSellTime) { latestSellTime = openTime; lastSell = openPrice; }
            }
         }
      }
   }
}
