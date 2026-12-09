// PKGPATH: gno.land/r/gpolnft/vaultflow/filetests/z_02_overflow_total
package z_02_overflow_total

import (
	"chain"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/gpolnft/vaultflow"
)

func main(cur realm) {
	client := testutils.TestAddress("client")
	freelancer := testutils.TestAddress("freelancer")
	arbiter := testutils.TestAddress("arbiter")
	testing.SetRealm(testing.NewUserRealm(client))
	testing.SetOriginCaller(client)
	testing.SetOriginSend(chain.Coins{{Denom: vaultflow.Denom, Amount: 1000}})
	vaultflow.CreateEscrow(cross(cur), freelancer, arbiter, "Overflow", "Desc", 7, "M1,M2", "9223372036854775800,100")
}

// Error:
// vaultflow: integer overflow in total amount
