package com.bjoey.app.ui.settings.history

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.bjoey.app.data.local.dao.OrderDao
import com.bjoey.app.data.local.entity.OrderStatus
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn

/**
 * Room-backed ViewModel managing POS order history, summary stats, and live filtering.
 */
class HistoryViewModel(
    orderDao: OrderDao
) : ViewModel() {

    val orders: StateFlow<List<OrderHistoryEntry>> = orderDao.observeAllOrdersWithItems()
        .map { rows -> rows.map { it.toHistoryEntry() } }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5_000L),
            initialValue = emptyList()
        )

    private val _searchQuery = MutableStateFlow("")
    val searchQuery: StateFlow<String> = _searchQuery.asStateFlow()

    private val _selectedFilter = MutableStateFlow(HistoryFilter.TODAY)
    val selectedFilter: StateFlow<HistoryFilter> = _selectedFilter.asStateFlow()

    /**
     * Summary follows the active date scope: "Hari Ini" only counts today's orders,
     * every other filter counts all dates.
     */
    val summary: StateFlow<HistorySummary> = combine(orders, _selectedFilter) { list, filter ->
        val scoped = if (filter == HistoryFilter.TODAY) {
            list.filter { isToday(it.createdAt) }
        } else {
            list
        }
        val paidOrders = scoped.filter { it.status == OrderStatus.PAID }
        HistorySummary(
            totalOrders = scoped.size,
            paidCount = paidOrders.size,
            openCount = scoped.count { it.status == OrderStatus.OPEN },
            cancelledCount = scoped.count { it.status == OrderStatus.CANCELLED },
            totalPaidRevenue = paidOrders.sumOf { it.grandTotal }
        )
    }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5_000L),
            initialValue = HistorySummary()
        )

    /**
     * Stable per-filter counts from the full order list, so each chip badge
     * always matches what tapping that chip will show.
     */
    val filterCounts: StateFlow<HistoryFilterCounts> = orders
        .map { list ->
            HistoryFilterCounts(
                today = list.count { isToday(it.createdAt) },
                all = list.size,
                paid = list.count { it.status == OrderStatus.PAID },
                open = list.count { it.status == OrderStatus.OPEN },
                cancelled = list.count { it.status == OrderStatus.CANCELLED }
            )
        }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5_000L),
            initialValue = HistoryFilterCounts()
        )

    val filteredOrders: StateFlow<List<OrderHistoryEntry>> = combine(
        orders,
        _searchQuery,
        _selectedFilter
    ) { allOrders, query, filter ->
        val trimmed = query.trim()
        allOrders.filter { entry ->
            val matchesFilter = when (filter) {
                HistoryFilter.TODAY -> isToday(entry.createdAt)
                HistoryFilter.ALL -> true
                HistoryFilter.PAID -> entry.status == OrderStatus.PAID
                HistoryFilter.OPEN -> entry.status == OrderStatus.OPEN
                HistoryFilter.CANCELLED -> entry.status == OrderStatus.CANCELLED
            }
            val matchesQuery = trimmed.isEmpty() ||
                entry.displayOrderNumber.contains(trimmed, ignoreCase = true) ||
                entry.tableName.contains(trimmed, ignoreCase = true) ||
                entry.shiftLabel.contains(trimmed, ignoreCase = true) ||
                (entry.paymentMethod?.contains(trimmed, ignoreCase = true) == true) ||
                entry.items.any { it.itemTitle.contains(trimmed, ignoreCase = true) }

            matchesFilter && matchesQuery
        }
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000L),
        initialValue = emptyList()
    )

    fun onSearchQueryChange(query: String) {
        _searchQuery.value = query
    }

    fun onFilterSelected(filter: HistoryFilter) {
        _selectedFilter.value = filter
    }

    fun getOrderById(id: String): OrderHistoryEntry? {
        return orders.value.firstOrNull { it.id == id }
    }

    class Factory(private val orderDao: OrderDao) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            if (modelClass.isAssignableFrom(HistoryViewModel::class.java)) {
                return HistoryViewModel(orderDao) as T
            }
            throw IllegalArgumentException("Unknown ViewModel class: ${modelClass.name}")
        }
    }
}
