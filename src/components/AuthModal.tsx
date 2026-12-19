        </div>

        {/* ACCOUNTS ON THIS DEVICE / QUICK LOGIN */}
        {view === 'login' && users.length > 0 && (() => {
          const visibleDeviceUsers = users.filter((u) => !hiddenDeviceIds.includes(u.id));
          const hiddenCount = users.length - visibleDeviceUsers.length;
          return (
            <>
              <hr className="border-slate-200 dark:border-slate-800" />
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    Accounts on this Device
                  </p>
                  {hiddenCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setHiddenDeviceIds(clearHiddenDeviceAccounts())}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      <RotateCcw size={11} />
                      Restore ({hiddenCount})
                    </button>
                  )}
                </div>

                {visibleDeviceUsers.length === 0 ? (
                  <p className="text-xs text-center text-slate-400 py-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl">
                    No saved accounts shown on this device. Log in above or restore removed shortcuts.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                    {visibleDeviceUsers.map((user) => {
                      const hasPassword = Boolean(getUserPassword(user.id));
                      return (
                        <div
                          key={user.id}
                          className="relative flex items-center gap-2 p-2 pr-7 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-900/30 border border-slate-200 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-600 transition-all group"
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectAccount(user)}
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <Avatar
                              src={user.avatar}
                              alt={user.name}
                              className="w-8 h-8 rounded-full shrink-0"
                              iconSize={15}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400">
                                {user.name}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                {user.email || user.phone || `@${user.username}`}
                              </p>
                            </div>
                            {!hasPassword && (
                              <span className="text-[9px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded shrink-0">
                                1-Click
                              </span>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (deviceMenuState?.user.id === user.id) {
                                setDeviceMenuState(null);
                                return;
                              }
                              const rect = e.currentTarget.getBoundingClientRect();
                              setDeviceMenuState({
                                user,
                                top: Math.min(window.innerHeight - 80, rect.bottom + 4),
                                left: Math.max(8, Math.min(window.innerWidth - 208, rect.right - 200)),
                              });
                            }}
                            title={`Account options for ${user.name}`}
                            aria-label={`Account options for ${user.name}`}
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <MoreVertical size={13} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {deviceMenuState &&
                createPortal(
                  <div
                    onMouseDown={(e) => e.stopPropagation()}
                    style={{ top: deviceMenuState.top, left: deviceMenuState.left }}
                    className="fixed z-[100] w-52 bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 p-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setHiddenDeviceIds(hideDeviceAccount(deviceMenuState.user.id));
                        setDeviceMenuState(null);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer text-left"
                    >
                      <Trash2 size={13} />
                      Remove account from device
                    </button>
                  </div>,
                  document.body
                )}
            </>
          );
        })()}
        </div>
      </div>