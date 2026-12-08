(module
  (import "input" "getKey" (func $f19435 (param i32 i32) (result i32)))
  (import "input" "getKeyDown" (func $f19436 (param i32 i32) (result i32)))
  (import "input" "unexpectedMetadataInit" (func $f2502 (param i32)))
  (import "input" "unexpectedTypeInit" (func $f22105 (param i32)))
  (memory (export "memory") 40)
  (func $f19875 (param $p0 i32) (param $p1 i32) (param $p2 i32)
    (local $l3 i32) (local $l4 i32) (local $l5 i32) (local $l6 i32) (local $l7 i32) (local $l8 i32)
    i32.const 2495649
    i32.load8_u
    i32.eqz
    if $I0
      i32.const 1778748
      call $f2502
      i32.const 1779248
      call $f2502
      i32.const 2495649
      i32.const 1
      i32.store8
    end
    i32.const 8
    i32.const 4
    local.get $p1
    select
    local.set $l3
    i32.const 1778748
    i32.load
    local.tee $p2
    i32.load offset=112
    i32.eqz
    if $I1
      local.get $p2
      call $f22105
      i32.const 1778748
      i32.load
      local.set $p2
    end
    i32.const 1779248
    i32.load
    local.tee $l5
    i32.load offset=112
    local.set $l6
    block $B2
      local.get $p2
      i32.load offset=76
      local.get $l3
      i32.add
      i32.load
      local.tee $p2
      i32.load offset=12
      i32.const 0
      i32.gt_s
      if $I3
        local.get $p2
        i32.load offset=16
        local.set $l4
        local.get $l6
        i32.eqz
        if $I4
          local.get $l5
          call $f22105
        end
        local.get $l4
        i32.const 0
        call $f19436
        local.set $l4
        local.get $p2
        i32.load offset=16
        i32.const 0
        call $f19435
        local.set $l3
        local.get $p2
        i32.const 12
        i32.add
        local.tee $l5
        i32.load
        i32.const 2
        i32.ge_s
        if $I5
          local.get $p2
          i32.const 16
          i32.add
          local.set $l8
          i32.const 1
          local.set $p2
          loop $L6
            i32.const 1
            local.get $p2
            i32.shl
            local.tee $l6
            i32.const 0
            local.get $l8
            local.get $p2
            i32.const 2
            i32.shl
            i32.add
            local.tee $l7
            i32.load
            i32.const 0
            call $f19436
            select
            local.get $l4
            i32.or
            local.set $l4
            local.get $l6
            i32.const 0
            local.get $l7
            i32.load
            i32.const 0
            call $f19435
            select
            local.get $l3
            i32.or
            local.set $l3
            local.get $p2
            i32.const 1
            i32.add
            local.tee $p2
            local.get $l5
            i32.load
            i32.lt_s
            br_if $L6
          end
        end
        block $B7
          local.get $l3
          i32.const 18
          i32.and
          i32.const 18
          i32.ne
          if $I8
            local.get $l3
            i32.const 6
            i32.shr_u
            i32.const 64
            i32.and
            local.get $l3
            i32.or
            local.set $l3
            br $B7
          end
          local.get $l3
          i32.const 64
          i32.or
          local.set $l3
          local.get $l4
          i32.const 18
          i32.and
          i32.eqz
          br_if $B7
          local.get $l4
          i32.const -83
          i32.and
          i32.const 64
          i32.or
          local.set $l4
        end
        i32.const 275
        i32.const 100
        local.get $p1
        select
        local.set $p2
        i32.const 276
        i32.const 97
        local.get $p1
        select
        local.set $l7
        br $B2
      end
      i32.const 275
      i32.const 100
      local.get $p1
      select
      local.set $p2
      i32.const 276
      i32.const 97
      local.get $p1
      select
      local.set $l7
      local.get $l6
      i32.eqz
      if $I9
        local.get $l5
        call $f22105
      end
      i32.const 0
      local.set $l3
    end
    local.get $p2
    i32.const 0
    call $f19435
    local.set $l6
    local.get $l7
    i32.const 0
    call $f19435
    local.set $l7
    i32.const 274
    i32.const 115
    local.get $p1
    select
    i32.const 0
    call $f19435
    local.set $l5
    i32.const 273
    i32.const 119
    local.get $p1
    select
    i32.const 0
    call $f19436
    local.set $p2
    block $B10
      local.get $p1
      br_if $B10
      local.get $p2
      br_if $B10
      i32.const 32
      i32.const 0
      call $f19436
      local.set $p2
    end
    local.get $p0
    v128.const i32x4 0x00000000 0x00000000 0x00000000 0x00000000
    v128.store align=4
    local.get $p0
    local.get $l6
    local.get $l7
    i32.sub
    local.get $l4
    local.get $l4
    i32.const -138
    i32.and
    i32.const 128
    i32.or
    local.get $l4
    local.get $l4
    i32.const 9
    i32.and
    select
    local.get $l3
    i32.const 9
    i32.and
    i32.const 9
    i32.ne
    select
    local.get $l5
    local.get $p2
    local.get $l3
    i32.const 0
    call $f19311)
  (func $f19311 (param $p0 i32) (param $p1 i32) (param $p2 i32) (param $p3 i32) (param $p4 i32) (param $p5 i32) (param $p6 i32)
    i32.const 2494979
    i32.load8_u
    i32.eqz
    if $I0
      i32.const 1779564
      call $f2502
      i32.const 2494979
      i32.const 1
      i32.store8
    end
    i32.const 1779564
    i32.load
    local.tee $p6
    i32.load offset=112
    i32.eqz
    if $I1
      local.get $p6
      call $f22105
    end
    local.get $p1
    i32.const 0
    call $f15273
    local.set $p1
    local.get $p0
    local.get $p2
    i32.store offset=8
    local.get $p0
    local.get $p1
    i32.store
    local.get $p0
    local.get $p5
    i32.store offset=12
    local.get $p0
    local.get $p4
    i32.store8 offset=5
    local.get $p0
    local.get $p3
    i32.store8 offset=4)
  (func $f15273 (param $p0 i32) (param $p1 i32) (result i32)
    local.get $p0
    i32.const 31
    i32.shr_s
    i32.const 0
    local.get $p0
    i32.sub
    i32.const 31
    i32.shr_u
    i32.or)
  (export "ReadInput" (func $f19875))
)
